# Stripe Connect Implementation Documentation

## Overview

The CallBrain API implements **Stripe Connect Standard OAuth** to allow admin and agency users to connect their Stripe accounts. This enables the platform to process payments on behalf of connected accounts with revenue sharing capabilities.

## Architecture

### Components

1. **Service Layer**: `src/services/stripe/stripeConnectService.js`
2. **Controller Layer**: `src/controllers/stripeController.js`
3. **Routes**: `src/routes/stripe.js`
4. **Webhook Handler**: `src/controllers/webhookController.js`
5. **User Model**: Stores Stripe account information

---

## Flow Diagram

```
1. User Initiates Connection
   ↓
2. POST /api/v1/stripe/connect
   ↓
3. Generate OAuth URL with state parameter
   ↓
4. User redirected to Stripe OAuth page
   ↓
5. User authorizes application
   ↓
6. Stripe redirects to callback URL
   ↓
7. GET /api/v1/stripe/oauth/callback
   ↓
8. Exchange authorization code for account ID
   ↓
9. Store account ID in user document
   ↓
10. Redirect to frontend with success/error
```

---

## Implementation Details

### 1. OAuth Flow Initiation

**Endpoint**: `POST /api/v1/stripe/connect`

**Access**: Requires authentication + admin/agency role

**Process**:

- Validates user role (admin or agency only)
- Checks if user already has a connected Stripe account
- Generates a secure state parameter (32-byte hex string)
- Stores state in user document with 10-minute expiration
- Creates OAuth authorization URL with:
  - `client_id`: From `STRIPE_CONNECT_CLIENT_ID` env variable
  - `redirect_uri`: `${BASE_URL}/api/v1/stripe/oauth/callback`
  - `scope`: `read_write`
  - `state`: CSRF protection token
  - `stripe_user[email]`: Pre-fills user email (optional)

**Response**:

```json
{
  "message": "Stripe Connect OAuth URL created",
  "data": {
    "authorizationUrl": "https://connect.stripe.com/oauth/authorize?...",
    "state": "abc123...",
    "redirectUri": "http://localhost:4000/api/v1/stripe/oauth/callback"
  }
}
```

### 2. OAuth Callback Handler

**Endpoint**: `GET /api/v1/stripe/oauth/callback`

**Access**: Public (called by Stripe)

**Process**:

1. Receives `code` and `state` from Stripe query parameters
2. Validates state parameter (finds user by state, checks expiration)
3. Exchanges authorization code for access token using `stripe.oauth.token()`
4. Retrieves account details using `stripe.accounts.retrieve()`
5. Updates user document with:
   - `stripeAccountId`: The connected Stripe account ID
   - `stripeAccountStatus`: "pending", "restricted", "enabled", or "rejected"
   - `stripeOnboardingCompleted`: Boolean
   - `stripeChargesEnabled`: Boolean
   - `stripePayoutsEnabled`: Boolean
   - Clears OAuth state and expiry
6. Redirects to frontend with success/error status

**Error Handling**:

- Invalid or expired state → Error redirect
- Invalid authorization code → Error redirect
- User already connected → Error in initial request

### 3. Account Status Retrieval

**Endpoint**: `GET /api/v1/stripe/account-status`

**Access**: Requires authentication + admin/agency role

**Process**:

- Retrieves current user's Stripe account status
- Fetches latest account details from Stripe
- Updates local user document with latest status
- Returns comprehensive account information

**Response**:

```json
{
  "connected": true,
  "status": "enabled",
  "onboardingCompleted": true,
  "accountId": "acct_xxx",
  "capabilities": {...},
  "requirements": {...},
  "chargesEnabled": true,
  "payoutsEnabled": true,
  "country": "US",
  "defaultCurrency": "usd"
}
```

### 4. Account Disconnection

**Endpoint**: `POST /api/v1/stripe/disconnect`

**Access**: Requires authentication + admin/agency role

**Process**:

1. Checks for active subscriptions/plans (prevents disconnect if active)
2. Calls `stripe.oauth.deauthorize()` to disconnect from Stripe
3. Clears all Stripe-related fields from user document
4. Returns success response

**Business Rules**:

- Admin: Cannot disconnect if they have active agency plans
- Agency: Cannot disconnect if they have:
  - Active subscriptions to admin plans
  - Active client subscriptions
  - Active client plans

### 5. Changing Stripe Connection

**Can users change their Stripe connection?**

**Yes, but with restrictions:**

#### Current Implementation Behavior

1. **Direct Change Not Allowed**:

   - The system prevents connecting a new Stripe account if one already exists
   - Error: `"User already has a connected Stripe account"` (400)

2. **Two-Step Process Required**:

   - **Step 1**: Disconnect existing Stripe account
     - Must have NO active subscriptions/plans
     - Call: `POST /api/v1/stripe/disconnect`
   - **Step 2**: Connect new Stripe account
     - After successful disconnect, call: `POST /api/v1/stripe/connect`

3. **Restrictions on Change**:
   - ❌ **Cannot change if active subscriptions exist**
     - Admin: Cannot change if they have active agency plans
     - Agency: Cannot change if they have:
       - Active subscriptions to admin plans
       - Active client subscriptions
       - Active client plans
   - ✅ **Can change if no active subscriptions**
     - Must disconnect first
     - Then connect new account

#### Change Process Flow

```
1. Check Active Subscriptions
   ↓
2. POST /api/v1/stripe/check-active-subscriptions
   ↓
3. If hasActiveBusiness = false:
   ↓
4. POST /api/v1/stripe/disconnect (disconnect old account)
   ↓
5. POST /api/v1/stripe/connect (connect new account)
   ↓
6. Complete OAuth flow with new account
```

#### Example: Changing Stripe Account

```javascript
// Step 1: Check if change is allowed
GET /api/v1/stripe/check-active-subscriptions
Response: { hasActiveBusiness: false }

// Step 2: Disconnect existing account
POST /api/v1/stripe/disconnect
Response: { message: "Stripe account disconnected successfully" }

// Step 3: Connect new account
POST /api/v1/stripe/connect
Response: { authorizationUrl: "https://connect.stripe.com/oauth/authorize?...", ... }

// Step 4: Complete OAuth flow with new account
```

#### Important Notes

- **Data Impact**: Disconnecting will clear all Stripe account data from the user document
- **Subscription Impact**: Existing subscriptions tied to the old Stripe account may be affected
- **Best Practice**: Only allow account changes when no active business exists
- **Future Enhancement**: Consider implementing a single-step "change account" endpoint that handles disconnect + connect atomically

### 6. Webhook Handling

**Endpoints**:

- `POST /api/webhooks/stripe` - Platform webhooks
- `POST /api/webhooks/stripe-connect` - Connect account webhooks

**Supported Events**:

#### `account.updated`

- Triggered when a connected account is updated
- Updates user document with latest account status
- Syncs: status, onboarding completion, charges/payouts enabled

#### `account.application.deauthorized`

- Triggered when user disconnects account from Stripe dashboard
- Clears all Stripe-related fields from user document

**Security**:

- Webhook signature verification using `stripe.webhooks.constructEvent()`
- Separate webhook secrets for platform and connect webhooks
- Validates webhook source authenticity

---

## User Model Fields

The User model stores the following Stripe-related fields:

```javascript
{
  stripeAccountId: String,              // Connected Stripe account ID
  stripeAccountStatus: String,          // "pending" | "restricted" | "enabled" | "rejected"
  stripeOnboardingCompleted: Boolean,   // Whether onboarding is complete
  stripeChargesEnabled: Boolean,        // Whether account can accept charges
  stripePayoutsEnabled: Boolean,        // Whether account can receive payouts
  stripeOAuthState: String,             // OAuth state parameter (temporary)
  stripeOAuthStateExpiry: Date          // OAuth state expiration (temporary)
}
```

---

## Account Status Determination

The system determines account status based on Stripe account object:

1. **rejected**: Account has `disabled_reason` in requirements
2. **restricted**: Account has items in `currently_due` requirements
3. **enabled**: Account has both `charges_enabled` and `payouts_enabled` true
4. **pending**: Default status (account not fully set up)

---

## Payment Processing

### Connected Account Payments

The service provides methods to create payments on connected accounts:

#### `createPaymentWithSplit()`

- Creates a payment intent on a connected account
- Supports application fee (revenue split)
- Uses platform account to charge, splits to connected account

#### `createSubscriptionWithSplit()`

- Creates a subscription on a connected account
- Supports application fee percentage
- Handles recurring payments with revenue sharing

#### `createCheckoutSession()`

- Creates a Stripe Checkout session for subscriptions
- Supports trial periods
- Configures payment methods and metadata

#### `createCustomerPortalSession()`

- Creates a billing portal session for customers
- Allows customers to manage their subscriptions
- Works with connected accounts

---

## Environment Variables

Required environment variables:

```env
# Stripe Platform Keys
STRIPE_SECRET_KEY=sk_test_xxx                    # Platform secret key
STRIPE_PUBLISHABLE_KEY=pk_test_xxx               # Platform publishable key

# Stripe Connect
STRIPE_CONNECT_CLIENT_ID=ca_xxx                  # Connect OAuth client ID

# Webhooks
STRIPE_WEBHOOK_SECRET=whsec_xxx                  # Platform webhook secret
STRIPE_CONNECT_WEBHOOK_SECRET=whsec_xxx          # Connect webhook secret

# Application URLs
BASE_URL=http://localhost:4000                   # Backend base URL
FRONTEND_URL=http://localhost:3000               # Frontend URL for redirects
```

---

## Setup Process

### 1. Stripe Dashboard Setup

1. Create a Stripe account (if not already created)
2. Navigate to **Developers → API keys**
3. Copy **Secret key** and **Publishable key**
4. Navigate to **Connect → Settings**
5. Enable **Standard accounts** (OAuth)
6. Copy **Client ID** (starts with `ca_`)

### 2. Webhook Configuration

1. Navigate to **Developers → Webhooks**
2. Click **Add endpoint**
3. Add endpoint for platform webhooks:
   - URL: `https://your-domain.com/api/webhooks/stripe`
   - Events: `checkout.session.completed`, `customer.subscription.*`, etc.
4. Add endpoint for Connect webhooks:
   - URL: `https://your-domain.com/api/webhooks/stripe-connect`
   - Events: `account.updated`, `account.application.deauthorized`
5. Copy webhook signing secrets

### 3. Local Development

For local webhook testing:

```bash
# Install Stripe CLI
npm install -g stripe

# Login to Stripe
stripe login

# Forward webhooks to local server
stripe listen --forward-to localhost:4000/api/webhooks/stripe
stripe listen --forward-to localhost:4000/api/webhooks/stripe-connect --connect
```

### 4. Run Setup Script

```bash
node setup_stripe.js
```

This interactive script helps configure environment variables.

---

## Testing

### Test Script

Run the test script to verify Stripe Connect integration:

```bash
node test_stripe_connect.js
```

**Test Flow**:

1. Login as admin/agency
2. Check initial account status
3. Initiate Stripe Connect OAuth
4. Check account status after OAuth
5. Test token refresh (if applicable)
6. Test payment creation (admin only)

### Manual Testing

1. **Initiate Connection**:

   ```bash
   POST /api/v1/stripe/connect
   Authorization: Bearer <token>
   ```

2. **Complete OAuth**:

   - Open authorization URL in browser
   - Authorize application
   - Verify callback redirect

3. **Check Status**:

   ```bash
   GET /api/v1/stripe/account-status
   Authorization: Bearer <token>
   ```

4. **Disconnect**:
   ```bash
   POST /api/v1/stripe/disconnect
   Authorization: Bearer <token>
   ```

---

## Security Considerations

1. **CSRF Protection**: State parameter prevents CSRF attacks
2. **State Expiration**: OAuth state expires after 10 minutes
3. **Webhook Verification**: All webhooks are verified using signatures
4. **Role-Based Access**: Only admin and agency can connect accounts
5. **Business Logic**: Prevents disconnection with active subscriptions

---

## Common Issues & Solutions

### Issue: "Stripe Connect Client ID not configured"

**Solution**: Set `STRIPE_CONNECT_CLIENT_ID` in environment variables

### Issue: "Invalid or expired state parameter"

**Solution**: OAuth state expired (10 minutes). Restart the connection flow.

### Issue: "User already has a connected Stripe account"

**Solution**: User must disconnect existing account before connecting a new one.

### Issue: "Cannot disconnect Stripe account while active subscriptions exist"

**Solution**: Cancel all active subscriptions and plans before disconnecting.

### Issue: Webhook signature verification fails

**Solution**:

- Verify webhook secret is correct
- Ensure raw body is used for webhook verification
- Check that webhook endpoint is publicly accessible

---

## Usage Examples

### Credit Purchase Flow

When a client purchases credits:

1. System retrieves agency's connected Stripe account
2. Creates payment intent on agency's account
3. Charges client's payment method
4. Application fee goes to platform
5. Remaining amount goes to agency

### Subscription Flow

When a client subscribes to a plan:

1. System creates checkout session on agency's account
2. Client completes payment on Stripe Checkout
3. Webhook receives `checkout.session.completed` event
4. System creates subscription record
5. Revenue is split between platform and agency

---

## API Reference

### Routes

| Method | Endpoint                                    | Description                | Access        |
| ------ | ------------------------------------------- | -------------------------- | ------------- |
| POST   | `/api/v1/stripe/connect`                    | Initiate OAuth             | Admin, Agency |
| GET    | `/api/v1/stripe/oauth/callback`             | OAuth callback             | Public        |
| GET    | `/api/v1/stripe/account-status`             | Get account status         | Admin, Agency |
| GET    | `/api/v1/stripe/check-active-subscriptions` | Check active subscriptions | Admin, Agency |
| POST   | `/api/v1/stripe/disconnect`                 | Disconnect account         | Admin, Agency |

### Service Methods

| Method                          | Description                                |
| ------------------------------- | ------------------------------------------ |
| `createOAuthUrl()`              | Generate OAuth authorization URL           |
| `handleOAuthCallback()`         | Handle OAuth callback and store account ID |
| `getAccountStatus()`            | Retrieve and sync account status           |
| `deauthorizeAccount()`          | Disconnect Stripe account                  |
| `createPaymentWithSplit()`      | Create payment with revenue split          |
| `createSubscriptionWithSplit()` | Create subscription with revenue split     |
| `createCheckoutSession()`       | Create Checkout session                    |
| `createCustomerPortalSession()` | Create Customer Portal session             |
| `handleWebhook()`               | Handle webhook events                      |

---

## Additional Resources

- [Stripe Connect Documentation](https://stripe.com/docs/connect)
- [Stripe OAuth Reference](https://stripe.com/docs/connect/oauth-reference)
- [Stripe Webhooks Guide](https://stripe.com/docs/webhooks)
- [Test Script](./test_stripe_connect.js)
- [Setup Script](./setup_stripe.js)

---

## Notes

- This implementation uses **Stripe Connect Standard** (OAuth flow)
- The platform acts as the **platform account**
- Admin and agency users connect as **connected accounts**
- Revenue can be split between platform and connected accounts
- Webhooks keep account status synchronized with Stripe
- The system stores only the account ID, not access tokens (more secure)
