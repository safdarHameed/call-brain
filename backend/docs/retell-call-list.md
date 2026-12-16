# Retell Call List Implementation

## Overview

This document describes the implementation of call list/history retrieval for Retell AI agents.

## Architecture

### Components

1. **RetellCallListAdapter** (`services/retell/retellCallListAdapter.js`)

   - Handles API communication with Retell
   - Filters calls by agent ID
   - Supports pagination

2. **CallListController** (`controllers/callListController.js`)
   - Validates user ownership of agent
   - Transforms Retell response to standardized format
   - Supports both VAPI and Retell providers

## API Endpoint

### Get Call List

```
GET /api/v1/call-list/:agentId
```

**Headers:**

```
Authorization: Bearer <JWT_TOKEN>
```

**Response:**

```json
{
  "success": true,
  "calls": [
    {
      "callId": "Jabr9TXYYJHfvl6Syypi88rdAHYHmcq6",
      "assistantId": "agent_xxxxxxxxxxxxxxxxxxxxxxxxxx",
      "assistantPhoneNumber": "+14155551234",
      "customerPhoneNumber": "+14155555678",
      "endedReason": "agent_hangup",
      "successEvaluation": "true",
      "startTime": "2023-12-22T19:06:47.333Z",
      "duration": 10.5,
      "cost": 0.07,
      "transcript": "Agent: hi how are you doing?\nUser: Doing pretty well...",
      "messages": [...],
      "recording": {
        "mono": "https://retellai.s3.us-west-2.amazonaws.com/.../recording.wav",
        "stereo": "https://retellai.s3.us-west-2.amazonaws.com/.../recording_multichannel.wav",
        "assistant": null,
        "customer": null
      }
    }
  ]
}
```

## Retell API Details

### Endpoint

```
POST https://api.retellai.com/v2/list-calls
```

### Request Body

```json
{
  "filter_criteria": {
    "agent_id": ["agent_xxxxxxxxxxxxxxxxxxxxxxxxxx"]
  },
  "limit": 50,
  "skip": 0,
  "sort_order": "descending"
}
```

### Response Fields

| Retell Field                    | Our Standardized Field | Notes                       |
| ------------------------------- | ---------------------- | --------------------------- |
| `call_id`                       | `callId`               | Unique call identifier      |
| `agent_id`                      | `assistantId`          | Agent that handled the call |
| `from_number`                   | `assistantPhoneNumber` | Phone number used by agent  |
| `to_number`                     | `customerPhoneNumber`  | Customer's phone number     |
| `disconnection_reason`          | `endedReason`          | Why the call ended          |
| `call_analysis.call_successful` | `successEvaluation`    | Boolean as string           |
| `start_timestamp`               | `startTime`            | ISO timestamp               |
| `duration_ms`                   | `duration`             | Converted to seconds        |
| `call_cost.combined_cost`       | `cost`                 | Total call cost             |
| `transcript`                    | `transcript`           | Full conversation text      |
| `transcript_with_tool_calls`    | `messages`             | Detailed message array      |
| `recording_url`                 | `recording.mono`       | Combined audio              |
| `recording_multi_channel_url`   | `recording.stereo`     | Multi-channel audio         |

## Key Differences: Retell vs VAPI

### Phone Numbers

- **VAPI**: Uses `assistantPhoneNumber` and `customerPhoneNumber`
- **Retell**: Uses `from_number` and `to_number`

### Duration

- **VAPI**: Calculate from `startedAt` and `endedAt`
- **Retell**: Provided as `duration_ms` (milliseconds)

### Success Evaluation

- **VAPI**: String from `analysis.successEvaluation`
- **Retell**: Boolean from `call_analysis.call_successful`

### Transcript Format

- **VAPI**: Single `transcript` string
- **Retell**: Can use `transcript` or build from `transcript_object`

### Recording URLs

- **VAPI**: Has separate assistant/customer channels
- **Retell**: Only provides mono and stereo (multi-channel)

### Disconnection Reason

- **VAPI**: `endedReason`
- **Retell**: `disconnection_reason`

## Usage Example

### Backend (Node.js)

```javascript
const RetellCallListAdapter = require("./services/retell/retellCallListAdapter");

const adapter = new RetellCallListAdapter(apiKey);
const result = await adapter.listCallsByAgent("agent_123", {
  limit: 50,
  skip: 0,
  sortOrder: "descending",
});

if (result.success) {
  console.log(`Found ${result.data.length} calls`);
}
```

### Frontend (React)

```typescript
import { useCallList } from "@/hooks/api/useCallList";

function CallHistory({ agentId }: { agentId: string }) {
  const { data, isLoading } = useCallList(agentId);

  if (isLoading) return <div>Loading calls...</div>;

  return (
    <div>
      {data?.calls.map((call) => (
        <div key={call.callId}>
          <p>From: {call.assistantPhoneNumber}</p>
          <p>To: {call.customerPhoneNumber}</p>
          <p>Duration: {call.duration}s</p>
        </div>
      ))}
    </div>
  );
}
```

## Pagination

The adapter supports pagination through options:

```javascript
// Get first 50 calls
await adapter.listCallsByAgent(agentId, { limit: 50, skip: 0 });

// Get next 50 calls
await adapter.listCallsByAgent(agentId, { limit: 50, skip: 50 });
```

## Error Handling

### Common Errors

1. **Invalid API Key**

```json
{
  "success": false,
  "error": "Authentication failed"
}
```

2. **Agent Not Found**

```json
{
  "success": false,
  "error": "Forbidden: Agent not found, not owned by user, or does not match selected provider"
}
```

3. **Invalid Agent ID**

```json
{
  "success": false,
  "error": "Failed to fetch calls"
}
```

## Notes

1. **Authentication**: Uses user's Retell API key from credentials
2. **Agent Ownership**: Validates user owns the agent before fetching calls
3. **Provider Matching**: Ensures agent provider matches selected provider
4. **Data Standardization**: Transforms Retell data to match VAPI format for frontend compatibility
5. **Caching**: Frontend uses React Query with 30-second stale time

## Future Improvements

1. Add support for date range filtering
2. Implement call status filtering (registered, ongoing, ended)
3. Add support for searching calls by transcript content
4. Cache call lists to reduce API calls
5. Add batch operations for multiple agents
