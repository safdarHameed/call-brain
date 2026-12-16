# Call List Implementation Comparison: VAPI vs Retell

## Quick Comparison Table

| Feature                 | VAPI                                          | Retell                                    |
| ----------------------- | --------------------------------------------- | ----------------------------------------- |
| **API Method**          | GET with query params                         | POST with JSON body                       |
| **Endpoint**            | `/call?assistantId=...`                       | `/v2/list-calls`                          |
| **Filter Format**       | Query string                                  | JSON filter_criteria                      |
| **Phone Number Fields** | `assistantPhoneNumber`, `customerPhoneNumber` | `from_number`, `to_number`                |
| **Duration**            | Calculate from timestamps                     | Provided as `duration_ms`                 |
| **Success Metric**      | `analysis.successEvaluation` (string)         | `call_analysis.call_successful` (boolean) |
| **End Reason**          | `endedReason`                                 | `disconnection_reason`                    |
| **Separate Channels**   | ✅ Yes (assistant/customer)                   | ❌ No (mono/stereo only)                  |
| **Pagination**          | Not documented                                | ✅ `skip` and `limit`                     |
| **SDK Support**         | ✅ Full                                       | ⚠️ Partial (uses direct API)              |

---

## API Structure

### VAPI

```javascript
// Simple GET request with query parameter
GET https://api.vapi.ai/call?assistantId=abc123

// No request body needed
// Returns array of calls directly
```

### Retell

```javascript
// POST request with JSON body
POST https://api.retellai.com/v2/list-calls

// Request body required:
{
  "filter_criteria": {
    "agent_id": ["agent_abc123"]
  },
  "limit": 50,
  "skip": 0,
  "sort_order": "descending"
}
```

---

## Response Format Mapping

### Phone Numbers

```javascript
// VAPI
{
  assistantPhoneNumber: "+14155551234",
  customerPhoneNumber: "+14155555678"
}

// Retell
{
  from_number: "+14155551234",
  to_number: "+14155555678"
}

// Our Standardized Format (for both)
{
  assistantPhoneNumber: "+14155551234",
  customerPhoneNumber: "+14155555678"
}
```

### Duration

```javascript
// VAPI - Calculate manually
{
  startedAt: "2023-12-22T19:06:47.333Z",
  endedAt: "2023-12-22T19:06:57.855Z"
}
// duration = (endedAt - startedAt) / 1000 = 10.5 seconds

// Retell - Provided directly
{
  duration_ms: 10500
}
// duration = duration_ms / 1000 = 10.5 seconds

// Our Standardized Format
{
  duration: 10.5  // Always in seconds
}
```

### Success Evaluation

```javascript
// VAPI
{
  analysis: {
    successEvaluation: "true"; // String
  }
}

// Retell
{
  call_analysis: {
    call_successful: true; // Boolean
  }
}

// Our Standardized Format
{
  successEvaluation: "true"; // String (for consistency)
}
```

### Recordings

```javascript
// VAPI - Detailed structure
{
  recordingUrl: "https://...",
  stereoRecordingUrl: "https://...",
  artifact: {
    recording: {
      mono: {
        combinedUrl: "https://...",
        assistantUrl: "https://...",  // ✅ Separate agent channel
        customerUrl: "https://..."     // ✅ Separate customer channel
      },
      stereoUrl: "https://..."
    }
  }
}

// Retell - Simpler structure
{
  recording_url: "https://...",                    // Mono
  recording_multi_channel_url: "https://...",      // Stereo
  scrubbed_recording_url: "https://...",           // Privacy scrubbed
  scrubbed_recording_multi_channel_url: "https://..."
}

// Our Standardized Format
{
  recording: {
    mono: "https://...",
    stereo: "https://...",
    assistant: "https://..." || null,  // Only VAPI has this
    customer: "https://..." || null    // Only VAPI has this
  }
}
```

---

## Code Structure

### Adapter Pattern

Both use the same adapter pattern for consistency:

```javascript
// VAPI Adapter
class VapiCallListAdapter {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.baseUrl = "https://api.vapi.ai";
  }

  async listCallsByAgent(assistantId) {
    // Simple GET request
    const response = await fetch(
      `${this.baseUrl}/call?assistantId=${assistantId}`
    );
    return { success: true, data: await response.json() };
  }
}

// Retell Adapter
class RetellCallListAdapter {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.client = new Retell({ apiKey });
  }

  async listCallsByAgent(agentId, options = {}) {
    // POST request with filter
    const response = await fetch("https://api.retellai.com/v2/list-calls", {
      method: "POST",
      body: JSON.stringify({
        filter_criteria: { agent_id: [agentId] },
        limit: options.limit || 50,
        skip: options.skip || 0,
      }),
    });
    return { success: true, data: await response.json() };
  }
}
```

### Controller Logic

```javascript
// Unified controller supports both providers
if (selectedProvider === "vapi") {
  const adapter = new VapiCallListAdapter(apiKey);
  result = await adapter.listCallsByAgent(agentId);

  // Transform VAPI response to standard format
  calls = transformVapiCalls(result.data);
} else if (selectedProvider === "retell") {
  const adapter = new RetellCallListAdapter(apiKey);
  result = await adapter.listCallsByAgent(agentId);

  // Transform Retell response to standard format
  calls = transformRetellCalls(result.data);
}
```

---

## Unique Features

### VAPI-Only Features

- ✅ Separate assistant/customer audio channels
- ✅ Detailed participant information
- ✅ Simple query-based filtering

### Retell-Only Features

- ✅ Built-in pagination (skip/limit)
- ✅ Sort order control (ascending/descending)
- ✅ Multiple agent filtering in single request
- ✅ Detailed latency metrics (e2e, llm, tts, etc.)
- ✅ Call analysis with summary and sentiment
- ✅ LLM token usage tracking
- ✅ Privacy scrubbed recordings
- ✅ Knowledge base retrieval logs
- ✅ Public log URLs

---

## Performance Considerations

### VAPI

- **Pros**: Simple GET request, faster for small datasets
- **Cons**: No built-in pagination, may return large datasets

### Retell

- **Pros**: Built-in pagination, can filter multiple agents
- **Cons**: Requires POST request body, slightly more complex

---

## Frontend Impact

### Same Interface for Both Providers

```typescript
// Frontend uses same hook for both providers
const { data, isLoading } = useCallList(agentId);

// Response structure is identical regardless of provider
data?.calls.map((call) => ({
  callId: call.callId,
  duration: call.duration,
  cost: call.cost,
  recording: call.recording,
}));
```

### Provider-Specific Features

```typescript
// VAPI-specific: Separate audio channels
if (call.recording.assistant) {
  // Play agent-only audio
}

// Retell-specific: Detailed analytics
if (call.latency) {
  // Show latency metrics
}
```

---

## Migration Guide

If switching from VAPI to Retell:

1. **✅ No frontend changes needed** - Same data structure
2. **✅ Same API endpoint** - `/api/v1/call-list/:agentId`
3. **✅ Same response format** - Transformed to standard format
4. **⚠️ Recording channels** - Retell lacks separate assistant/customer channels
5. **⚠️ Analytics** - Different structure for call analysis

---

## Testing Checklist

### VAPI Testing

- [ ] Fetch calls for single agent
- [ ] Handle empty call list
- [ ] Handle API errors
- [ ] Verify phone numbers extracted correctly
- [ ] Verify duration calculated correctly
- [ ] Verify recordings accessible

### Retell Testing

- [ ] Fetch calls for single agent
- [ ] Handle empty call list
- [ ] Handle API errors
- [ ] Verify phone numbers extracted correctly
- [ ] Verify duration converted from ms
- [ ] Verify success evaluation converted to string
- [ ] Test pagination (skip/limit)
- [ ] Verify recordings accessible

---

## Best Practices

1. **Always use the adapter pattern** - Don't call APIs directly
2. **Transform responses** - Maintain consistent data structure
3. **Handle errors gracefully** - Return empty arrays on failure
4. **Validate agent ownership** - Security first
5. **Cache when possible** - Reduce API calls
6. **Document differences** - Help future developers

---

## Summary

Both implementations work seamlessly from the frontend perspective. The controller handles the complexity of different API structures and transforms them into a unified format. This abstraction allows the frontend to remain provider-agnostic while supporting both VAPI and Retell.

**Key Takeaway**: Different APIs, same developer experience. 🎉
