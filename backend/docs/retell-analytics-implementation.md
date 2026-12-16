# Retell Analytics Implementation

## Overview

Since Retell AI doesn't provide a dedicated analytics endpoint like VAPI, we've implemented analytics by:

1. Fetching calls using the `list-calls` endpoint with date filters
2. Processing the data on the backend to calculate metrics
3. Returning the same format as VAPI for frontend compatibility

## Key Feature: User Agent Filtering ✅

**IMPORTANT:** Analytics only shows data for agents owned by the requesting user.

### How It Works:

1. **Fetch User's Agents from Database**

   ```javascript
   const clientAgents = await Agent.find({
     createdBy: req.user.id, // ✅ Only user's agents
     provider: "retell",
     isActive: true,
   });

   const clientAssistantIds = clientAgents.map((agent) => agent.agentId);
   ```

2. **Pass Agent IDs to Retell API**

   ```javascript
   {
     filter_criteria: {
       agent_id: clientAssistantIds,  // ✅ Filter by user's agents
       start_timestamp: {
         lower_threshold: startDate,
         upper_threshold: endDate
       }
     }
   }
   ```

3. **Only User's Calls are Returned**
   - Retell API filters calls to only those agents
   - User A cannot see User B's analytics
   - Security enforced at API level

## Architecture

### Components

1. **RetellAnalyticsAdapter** (`services/retell/retellAnalyticsAdapter.js`)

   - Fetches calls using `list-calls` endpoint
   - Filters by agent IDs and date range
   - Calculates analytics metrics from raw call data
   - Handles pagination for large datasets

2. **AnalyticsController** (`controllers/analyticsController.js`)
   - Now supports both VAPI and Retell
   - Validates user owns the agents
   - Routes to appropriate adapter based on provider

## API Endpoints

### Get Client Analytics

```
GET /api/v1/analytics/client?start={ISO_DATE}&end={ISO_DATE}&step=day&timezone=UTC
```

**Query Parameters:**

- `start` (required): Start date in ISO 8601 format
- `end` (required): End date in ISO 8601 format
- `step` (optional): Time step - "day", "hour", "week", "month" (default: "day")
- `timezone` (optional): Timezone string (default: "UTC")

**Response:**

```json
{
  "success": true,
  "data": {
    "analytics": [
      {
        "name": "Total Call Duration",
        "result": [
          {
            "assistantId": "agent_123",
            "value": 3600
          }
        ]
      }
      // ... 6 more metric groups
    ],
    "timeRange": {
      "start": "2024-01-01T00:00:00.000Z",
      "end": "2024-01-31T23:59:59.999Z",
      "step": "day"
    },
    "timezone": "UTC",
    "provider": "retell",
    "clientAssistantIds": ["agent_123", "agent_456"],
    "totalAgents": 2
  },
  "message": "Client analytics retrieved successfully"
}
```

### Get Assistant Analytics

```
GET /api/v1/analytics/client/assistant/:assistantId?start={ISO_DATE}&end={ISO_DATE}
```

**Parameters:**

- `assistantId` (required): Assistant/Agent ID
- Query params same as above

## Date Filtering

Retell uses Unix timestamps in milliseconds:

```javascript
// Convert ISO to Unix timestamp
const startTimestamp = new Date("2024-01-01T00:00:00.000Z").getTime();
// Result: 1704067200000

// Retell API filter
{
  "filter_criteria": {
    "start_timestamp": {
      "lower_threshold": 1704067200000,
      "upper_threshold": 1706745599999
    }
  }
}
```

## Analytics Metrics

### 1. Total Call Duration

Sum of all call durations for each agent (in seconds)

**Calculation:**

```javascript
calls.reduce((sum, call) => sum + (call.duration_ms || 0), 0) / 1000;
```

### 2. Number of Calls by Type

Count of calls grouped by type (web_call, phone_call, etc.)

**Calculation:**

```javascript
calls.reduce((acc, call) => {
  acc[call.call_type] = (acc[call.call_type] || 0) + 1;
  return acc;
}, {});
```

### 3. Number of Failed Calls

Count of calls grouped by disconnection reason

**Calculation:**

```javascript
calls.reduce((acc, call) => {
  if (call.disconnection_reason) {
    acc[call.disconnection_reason] = (acc[call.disconnection_reason] || 0) + 1;
  }
  return acc;
}, {});
```

### 4. Number of Calls by Assistant

Total count of calls per agent

**Calculation:**

```javascript
callsByAgent[agentId].length;
```

### 5. Average Call Duration

Average duration per agent (in seconds)

**Calculation:**

```javascript
totalDuration / callCount / 1000;
```

### 6. Total Minutes

Total call time in minutes per agent

**Calculation:**

```javascript
sum(duration_ms) / 60000;
```

### 7. Success Evaluation

Count of successful vs failed calls

**Calculation:**

```javascript
calls.filter((call) => call.call_analysis?.call_successful).length;
```

## Data Flow

```
Frontend Request
    ↓
GET /api/v1/analytics/client?start=...&end=...
    ↓
Controller validates user & fetches user's agents from DB
    ↓
    ├─→ VAPI: Uses dedicated analytics endpoint
    │
    └─→ Retell: Uses list-calls with filters
        ↓
        POST /v2/list-calls with:
        - agent_id: [user's agent IDs]  ✅ Security filter
        - start_timestamp: { lower, upper }
        ↓
        Fetch calls with pagination (up to 1000 per request)
        ↓
        Process calls on backend:
        - Group by agent
        - Calculate 7 metrics
        - Format to match VAPI structure
        ↓
Return unified response to frontend
```

## Pagination Handling

Retell limits results per request (typically 1000 calls). We handle this with automatic pagination:

```javascript
let allCalls = [];
let skip = 0;
const limit = 1000;

while (true) {
  const batch = await fetchCalls({ limit, skip, ... });

  if (batch.length === 0) break;

  allCalls.push(...batch);
  skip += limit;

  if (batch.length < limit) break; // Last page
}
```

## Security

### 1. Agent Ownership Validation ✅

```javascript
// Only fetch agents owned by requesting user
const clientAgents = await Agent.find({
  createdBy: req.user.id, // ✅ User's ID
  provider: "retell",
  isActive: true,
});
```

### 2. API-Level Filtering ✅

```javascript
// Only send user's agent IDs to Retell
{
  filter_criteria: {
    agent_id: clientAssistantIds; // ✅ Only user's agents
  }
}
```

### 3. Double Verification

- Database query filters by user
- Retell API filters by agent IDs
- Cannot access other users' data

## Performance Considerations

### Current Implementation

- ⏱️ Real-time calculation (no caching)
- 📊 Process all calls on each request
- 🔄 Pagination for large datasets

### Performance Characteristics

| Calls    | Processing Time           |
| -------- | ------------------------- |
| 0-100    | < 1 second                |
| 100-500  | 1-2 seconds               |
| 500-1000 | 2-5 seconds               |
| 1000+    | 5-10 seconds (pagination) |

### Future Optimization (TODO)

1. **Caching**: Cache results for 5-10 minutes
2. **Background Jobs**: Pre-calculate daily/hourly
3. **Database Storage**: Store aggregated metrics
4. **Incremental Updates**: Only fetch new calls

## Comparison: VAPI vs Retell Analytics

| Feature        | VAPI                   | Retell                    |
| -------------- | ---------------------- | ------------------------- |
| **Endpoint**   | Dedicated `/analytics` | Uses `/list-calls`        |
| **Processing** | Server-side (VAPI)     | Client-side (Our backend) |
| **Speed**      | Fast (pre-computed)    | Slower (real-time calc)   |
| **Filtering**  | Post-fetch filtering   | Pre-fetch filtering ✅    |
| **Security**   | User agent filter      | User agent filter ✅      |
| **Date Range** | Native support         | Via timestamp filter      |
| **Pagination** | Not needed             | Auto-handled              |
| **Metrics**    | 7 predefined           | 7 matching                |

## Frontend Impact

**Zero Changes Required!** 🎉

The frontend uses the same hooks and gets the same response format:

```typescript
// Works for both VAPI and Retell
const { data } = useClientAnalytics({
  start: "2024-01-01T00:00:00.000Z",
  end: "2024-01-31T23:59:59.999Z",
  step: "day",
  timezone: "UTC",
});

// Response structure is identical
data.data.analytics.forEach((metric) => {
  console.log(metric.name, metric.result);
});
```

## Testing

### Test Cases

1. **User Agent Filtering**

   - [ ] User A cannot see User B's analytics
   - [ ] Only active agents are included
   - [ ] Deleted agents are excluded

2. **Date Range Filtering**

   - [ ] Calls within range are included
   - [ ] Calls outside range are excluded
   - [ ] Edge cases (start/end timestamps)

3. **Metrics Calculation**

   - [ ] Total duration matches sum
   - [ ] Average duration is correct
   - [ ] Success rate percentage accurate
   - [ ] Call counts match by type

4. **Empty Data Handling**

   - [ ] No agents returns empty analytics
   - [ ] No calls returns zero metrics
   - [ ] Invalid date range handled

5. **Pagination**
   - [ ] Fetches all calls (> 1000)
   - [ ] Stops at last page
   - [ ] No duplicate calls

## Example Request/Response

### Request

```bash
curl -X GET \
  'http://localhost:5000/api/v1/analytics/client?start=2024-01-01T00:00:00.000Z&end=2024-01-31T23:59:59.999Z&step=day&timezone=UTC' \
  -H 'Authorization: Bearer YOUR_JWT_TOKEN'
```

### Response

```json
{
  "success": true,
  "data": {
    "analytics": [
      {
        "name": "Total Call Duration",
        "result": [
          { "assistantId": "agent_abc123", "value": 1800 },
          { "assistantId": "agent_def456", "value": 3600 }
        ]
      },
      {
        "name": "Number of Calls by Assistant",
        "result": [
          { "assistantId": "agent_abc123", "count": 25 },
          { "assistantId": "agent_def456", "count": 40 }
        ]
      },
      {
        "name": "Success Evaluation",
        "result": [
          {
            "analysis.successEvaluation": "true",
            "assistantId": "agent_abc123",
            "count": 20
          },
          {
            "analysis.successEvaluation": "false",
            "assistantId": "agent_abc123",
            "count": 5
          }
        ]
      }
      // ... 4 more metrics
    ],
    "timeRange": {
      "start": "2024-01-01T00:00:00.000Z",
      "end": "2024-01-31T23:59:59.999Z",
      "step": "day"
    },
    "timezone": "UTC",
    "provider": "retell",
    "clientAssistantIds": ["agent_abc123", "agent_def456"],
    "totalAgents": 2
  },
  "message": "Client analytics retrieved successfully"
}
```

## Error Handling

### Common Errors

1. **No Agents Found**

```json
{
  "success": true,
  "data": {
    "analytics": [],
    "message": "No RETELL agents found for this client"
  }
}
```

2. **Invalid Date Range**

```json
{
  "success": false,
  "error": "timeRange with start and end dates is required"
}
```

3. **Agent Not Owned by User**

```json
{
  "success": false,
  "error": "Assistant not found or does not belong to this client"
}
```

4. **Retell API Error**

```json
{
  "success": false,
  "error": "Failed to fetch calls from Retell API"
}
```

## Summary

✅ **Analytics implemented for Retell using `list-calls` endpoint**
✅ **Only shows user's own agents (security enforced)**
✅ **Same 7 metrics as VAPI**
✅ **Same API response format**
✅ **Frontend requires zero changes**
✅ **Automatic pagination for large datasets**
✅ **Date range filtering supported**

**Result:** Unified analytics experience across both providers! 🎉
