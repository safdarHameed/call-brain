# 📞 Complete Call Webhook Flow Documentation

**Date:** Current  
**Status:** ✅ Fully Implemented

---

## 🔄 **COMPLETE FLOW: Call Webhook → Processing → Storage**

### **Step-by-Step Flow:**

```
1. 📞 Call Ends (VAPI/Retell)
   ↓
2. 🔔 Webhook Received
   POST /api/webhooks/vapi-agents (VAPI)
   POST /api/webhooks/retell-agents (Retell)
   ↓
3. 🔐 Subscription Verification (verifyActiveSubscription middleware)
   ↓
4. 💰 Usage Tracking & Billing
   ↓
5. ⚠️  Limit Enforcement
   ↓
6. 📝 Call Log Saving
   ↓
7. 🔍 Post-Call Analysis (Structured Outputs)
   ↓
8. 🔗 GHL Sync (if configured)
```

---

## 📋 **DETAILED STEP BREAKDOWN**

### **Step 1: Webhook Reception**

**VAPI:**

- **Endpoint:** `POST /api/webhooks/vapi-agents`
- **Event Type:** `end-of-call-report`
- **Payload:** Contains `message.assistant.id`, `message.durationMinutes`, call data

**Retell:**

- **Endpoint:** `POST /api/webhooks/retell-agents`
- **Event Types:** `call_started`, `call_ended`, `call_analyzed`
- **Payload:** Contains `call.agent_id`, `call.duration_ms`, call data

---

### **Step 2: Subscription Verification** 🔐

**Middleware:** `verifyActiveSubscription`

**What it does:**

1. Extracts agent ID from webhook payload
2. Finds agent in database
3. Gets agent owner (client)
4. Checks for active subscription:
   - Finds client plan subscription
   - Verifies Stripe subscription status
   - Must be `active` or `trialing`
5. If subscription invalid → **403 Forbidden**
6. If valid → Continue to webhook handler

**Code Location:** `src/middleware/verifyActiveSubscription.js`

---

### **Step 3: Usage Tracking & Billing** 💰

**Method:** `UsageService.trackCallMinutes(assistantId, minutes)`

**What it does:**

1. **Find Agent & Client:**

   - Find agent by `assistantId`
   - Get client who owns the agent
   - Get agency managing the client

2. **Get Subscription & Plan:**

   - Find active client plan subscription
   - Get monthly minutes limit from plan

3. **Get Current Usage:**

   - Find or create `ClientUsage` record for current billing period
   - Get current `minutes_used` and `minutes_limit`

4. **Calculate Usage:**

   - **Priority 1:** Use monthly plan minutes first
   - **Priority 2:** If monthly plan exhausted, use credits
   - Deduct from `client.credits.balance`

5. **Update Records:**

   - Update `ClientUsage.monthly_plan.minutes_used`
   - Update `ClientUsage.status` (if limit exceeded)
   - Update `User.credits.balance`

6. **Return Result:**
   ```javascript
   {
     clientId: "...",
     monthlyMinutesUsed: 100,
     creditsUsed: 20,
     remainingMinutes: 30,
     clientCreditsBalance: 50
   }
   ```

**Code Location:** `src/services/usageService.js`

---

### **Step 4: Limit Enforcement** ⚠️

**Method:** `UsageService.checkUsageLimits(clientId, assistantId)`

**What it checks:**

1. Get current usage status
2. Get client credit balance
3. Check if monthly plan exceeded (`status === "limit_exceeded"`)
4. Check if credits available
5. Determine if truly exceeded: `monthlyExceeded && creditBalance <= 0`

**If Limits Exceeded:**

- **Method:** `UsageService.handleUsageLimitExceeded(clientId, assistantId)`
- **Action:** Unassign ALL phone numbers for the client
- **Reason:** `"usage_limit_exceeded"`
- **Result:** Phone numbers become inactive (calls will fail)

**Code Location:** `src/services/usageService.js`

---

### **Step 5: Call Log Saving** 📝

**Method:** `WebhookController.saveVapiCallLog(message, clientId)`

**What it does:**

1. **Extract Call Data:**

   - Call ID: `message.call.id` or `message.id`
   - Assistant ID: `message.assistant.id`
   - Duration: Calculate from `startedAt` and `endedAt`
   - Phone numbers: Extract from various fields
   - Call direction: Inbound/Outbound
   - Transcript: `message.transcript`
   - Recording URL: `message.recordingUrl`

2. **Validate Agent Ownership:**

   - Find agent by `assistantId`
   - Verify agent belongs to `clientId`

3. **Create Call Log:**

   - Save to `CallLog` collection
   - Link to agent and client
   - Store all call metadata

4. **Fields Saved:**
   ```javascript
   {
     callId: "...",
     assistantId: "...",
     clientId: "...",
     duration: 120, // seconds
     direction: "Inbound",
     phoneNumber: "+1234567890",
     transcript: "...",
     recordingUrl: "...",
     status: "completed",
     createdAt: Date
   }
   ```

**Code Location:** `src/controllers/webhookController.js` (line 2820)

---

### **Step 6: Post-Call Analysis (Structured Outputs)** 🔍

**Method:** `WebhookController.syncVapiStructuredOutputsWithGhl(message, clientId)`

**What it does:**

1. **Extract Structured Outputs:**

   - From `message.artifact.structuredOutputs` (VAPI format)
   - Contains extracted data from call (e.g., customer name, email, appointment details)

2. **Find Structured Output Definitions:**

   - Query `StructuredOutput` collection
   - Filter by `assistantIds` (contains the assistant ID)
   - Filter by `createdBy` (client ID)
   - Filter by `provider: "vapi"`

3. **Extract Contact Information:**

   - Phone number: From `message.customer.number` or `message.participants.customer.phoneNumber`
   - Email: From structured outputs or `message.customer.email`
   - Name: From structured outputs or `message.customer.name`

4. **Process Each Structured Output:**

   - Match structured output data to definition
   - Extract field values from structured data
   - Map to GHL custom fields (if configured)

5. **Sync to GHL:**
   - Find or create contact in GHL
   - Update contact with extracted data
   - Create custom field entries if needed

**Code Location:** `src/controllers/webhookController.js` (line 1617)

---

### **Step 7: GHL Sync** 🔗

**What happens:**

1. **Get GHL Settings:**

   - Get `locationId` from client settings
   - Create GHL API client

2. **Find/Create Contact:**

   - Search by phone number or email
   - If not found, create new contact
   - If found, update existing contact

3. **Update Custom Fields:**

   - Map structured output fields to GHL custom fields
   - Update contact with extracted data
   - Handle field creation if needed

4. **Error Handling:**
   - If GHL sync fails, log error but don't fail webhook
   - Webhook still returns success to VAPI/Retell

---

## 📊 **COMPLETE FLOW DIAGRAM**

```
┌─────────────────────────────────────────────────────────────┐
│ 1. CALL ENDS (VAPI/Retell)                                  │
│    - Call completes                                          │
│    - Duration calculated                                     │
└────────────────────┬────────────────────────────────────────┘
                     ↓
┌─────────────────────────────────────────────────────────────┐
│ 2. WEBHOOK RECEIVED                                         │
│    POST /api/webhooks/vapi-agents                           │
│    POST /api/webhooks/retell-agents                         │
└────────────────────┬────────────────────────────────────────┘
                     ↓
┌─────────────────────────────────────────────────────────────┐
│ 3. SUBSCRIPTION VERIFICATION (Middleware)                   │
│    ✓ Extract agent ID                                       │
│    ✓ Find agent in database                                 │
│    ✓ Get client owner                                        │
│    ✓ Check Stripe subscription status                       │
│    ✓ Must be "active" or "trialing"                         │
│    ✗ If invalid → 403 Forbidden                            │
└────────────────────┬────────────────────────────────────────┘
                     ↓
┌─────────────────────────────────────────────────────────────┐
│ 4. USAGE TRACKING & BILLING                                 │
│    UsageService.trackCallMinutes()                          │
│    ├─ Find agent & client                                   │
│    ├─ Get subscription & plan limits                        │
│    ├─ Get current usage record                              │
│    ├─ Calculate: Monthly plan minutes first                  │
│    ├─ Then: Deduct from credits if needed                    │
│    └─ Update usage records                                  │
└────────────────────┬────────────────────────────────────────┘
                     ↓
┌─────────────────────────────────────────────────────────────┐
│ 5. LIMIT ENFORCEMENT                                        │
│    UsageService.checkUsageLimits()                          │
│    ├─ Check if monthly limit exceeded                        │
│    ├─ Check if credits available                            │
│    └─ If both exhausted:                                    │
│       └─ handleUsageLimitExceeded()                         │
│          └─ Unassign ALL phone numbers                      │
└────────────────────┬────────────────────────────────────────┘
                     ↓
┌─────────────────────────────────────────────────────────────┐
│ 6. CALL LOG SAVING                                          │
│    saveVapiCallLog()                                        │
│    ├─ Extract call data (ID, duration, phone, etc.)         │
│    ├─ Validate agent ownership                              │
│    └─ Save to CallLog collection                           │
└────────────────────┬────────────────────────────────────────┘
                     ↓
┌─────────────────────────────────────────────────────────────┐
│ 7. POST-CALL ANALYSIS                                       │
│    syncVapiStructuredOutputsWithGhl()                       │
│    ├─ Extract structured outputs from webhook               │
│    ├─ Find structured output definitions                    │
│    ├─ Extract contact info (phone, email, name)            │
│    └─ Process each structured output                        │
└────────────────────┬────────────────────────────────────────┘
                     ↓
┌─────────────────────────────────────────────────────────────┐
│ 8. GHL SYNC (if configured)                                 │
│    ├─ Get GHL locationId from client                        │
│    ├─ Find or create contact in GHL                         │
│    ├─ Map structured output fields to GHL custom fields     │
│    └─ Update contact with extracted data                    │
└────────────────────┬────────────────────────────────────────┘
                     ↓
┌─────────────────────────────────────────────────────────────┐
│ 9. RESPONSE                                                 │
│    Return 200 OK to VAPI/Retell                             │
│    (Even if some steps fail, webhook succeeds)             │
└─────────────────────────────────────────────────────────────┘
```

---

## 🔑 **KEY POINTS**

### **1. Subscription Check Happens FIRST**

- Before any processing, subscription is verified
- If subscription invalid, webhook is rejected immediately
- This prevents unauthorized usage

### **2. Billing Priority**

1. **Monthly Plan Minutes** (used first)
2. **Credit Balance** (used if monthly plan exhausted)
3. **Service Stop** (if both exhausted)

### **3. Error Handling**

- Each step has try-catch blocks
- If one step fails, others continue
- Webhook always returns success to VAPI/Retell (to prevent retries)
- Errors are logged but don't break the flow

### **4. Asynchronous Processing**

- Some steps run in parallel (call log + structured outputs)
- GHL sync is non-blocking
- Webhook responds quickly to VAPI/Retell

---

## 📝 **CODE LOCATIONS**

| Step               | File                                         | Method/Function                               |
| ------------------ | -------------------------------------------- | --------------------------------------------- |
| Webhook Route      | `src/routes/webhooks.js`                     | Router definition                             |
| Subscription Check | `src/middleware/verifyActiveSubscription.js` | `verifyActiveSubscription()`                  |
| Usage Tracking     | `src/services/usageService.js`               | `trackCallMinutes()`                          |
| Limit Check        | `src/services/usageService.js`               | `checkUsageLimits()`                          |
| Limit Enforcement  | `src/services/usageService.js`               | `handleUsageLimitExceeded()`                  |
| Call Log Saving    | `src/controllers/webhookController.js`       | `saveVapiCallLog()`                           |
| Structured Outputs | `src/controllers/webhookController.js`       | `syncVapiStructuredOutputsWithGhl()`          |
| GHL Sync           | `src/controllers/webhookController.js`       | (within `syncVapiStructuredOutputsWithGhl()`) |

---

## 🎯 **SUMMARY**

**When a call webhook is received:**

1. ✅ **Subscription verified** (must be active)
2. ✅ **Usage tracked** (minutes deducted from plan/credits)
3. ✅ **Limits checked** (if exceeded, phone numbers unassigned)
4. ✅ **Call log saved** (stored in database)
5. ✅ **Structured outputs processed** (extracted data from call)
6. ✅ **GHL synced** (if configured, contact updated)

**All steps are independent** - if one fails, others continue. The webhook always returns success to prevent retries from VAPI/Retell.

