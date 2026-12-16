# CallBrain API

Backend for [CallBrain](../README.md). The web app lives in [`../frontend`](../frontend).

A comprehensive backend platform for managing AI voice agents with multi-tenant architecture supporting admin, agency, and client roles.

## Features

- **Multi-tenant Architecture**: Support for admin, agency, whitelabel, and client users
- **AI Voice Providers**: Integration with VAPI and Retell AI
- **Phone Number Management**: Twilio integration for phone services
- **Knowledge Base Management**: File uploads and knowledge base creation
- **Agent Management**: Create and manage AI voice agents
- **Stripe Connect Integration**: Payment processing for agencies and clients
- **Authentication & Authorization**: JWT-based auth with role-based access control

## Quick Start

### Prerequisites

- Node.js (v16 or higher)
- MongoDB
- Stripe account (for payment processing)

### Installation

1. Clone the repository and enter the backend folder:
```bash
git clone git@github.com:safdarHameed/call-brain.git
cd call-brain/backend
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
```bash
cp .env.example .env
```

4. Configure Stripe Connect:
```bash
node setup_stripe.js
```

5. Create the first admin user:
```bash
ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD='a-strong-password' node create_admin_user.js
```

6. Start the development server:
```bash
npm run dev
```

## Environment Configuration

All variables are listed with placeholders in [`.env.example`](.env.example). The minimum needed to boot the server:

```env
MONGODB_URI=mongodb://localhost:27017/callbrain
JWT_SECRET=replace_with_a_long_random_string
PORT=5000
NODE_ENV=development
FRONTEND_URL=http://localhost:3000
STRIPE_SECRET_KEY=sk_test_xxx
STRIPE_WEBHOOK_SECRET=whsec_xxx
```

Stripe Connect, Vercel (custom domains), email, GoHighLevel and Google Calendar each need their own keys; see `.env.example`.

Vapi, Retell and Twilio credentials are **not** environment variables. Agencies and clients enter their own keys in the app, and they are stored per tenant.

## API Documentation

### Core APIs

- **Authentication**: `/api/v1/auth/*` - User registration, login, password reset
- **Agents**: `/api/v1/agents/*` - AI voice agent management
- **Phone Numbers**: `/api/v1/phone-numbers/*` - Phone number management
- **Knowledge Bases**: `/api/v1/knowledge-bases/*` - Knowledge base operations
- **Files**: `/api/v1/files/*` - File upload and management
- **Agency**: `/api/v1/agency/*` - Agency-specific operations
- **Client**: `/api/v1/client/*` - Client-specific operations

### Stripe Connect APIs

- **Connect Account**: `POST /api/v1/stripe/connect` - Initiate Stripe onboarding
- **Account Status**: `GET /api/v1/stripe/account-status` - Check connection status
- **Disconnect**: `POST /api/v1/stripe/disconnect` - Disconnect Stripe account
- **Webhooks**: `POST /api/webhooks/stripe` - Handle Stripe webhooks

Further documentation:
- [Call webhook flow](docs/CALL_WEBHOOK_FLOW.md) - what happens when a call ends (usage, billing, logs, CRM sync)
- [Stripe Connect](STRIPE_CONNECT_DOCUMENTATION.md)
- [Retell analytics](docs/retell-analytics-implementation.md)
- [Retell call list](docs/retell-call-list.md)

## User Roles & Permissions

### Admin
- Platform management
- Create agency plans
- Connect Stripe account for platform payments
- Monitor all platform activity

### Agency
- Manage clients
- Create client subscription plans
- Connect Stripe account for client payments
- Configure AI provider settings (VAPI/Retell)
- Manage agents and phone numbers for clients

### Client
- Subscribe to agency plans
- Configure Twilio credentials
- Use allocated resources (agents, phone numbers)
- Access usage analytics

## Stripe Connect Integration

The platform uses Stripe Connect to enable:

1. **Admin Revenue**: Platform receives payments from agencies
2. **Agency Revenue**: Agencies receive payments from clients
3. **Automated Onboarding**: Streamlined Stripe account setup
4. **Webhook Handling**: Real-time account status updates

### Setup Stripe Connect

1. Run the setup wizard:
```bash
node setup_stripe.js
```

2. Configure webhooks in Stripe Dashboard:
   - Go to https://dashboard.stripe.com/webhooks
   - Add endpoint: `https://your-domain.com/api/webhooks/stripe`
   - Select events: `account.updated`, `account.application.deauthorized`

3. For local development, use Stripe CLI:
```bash
stripe listen --forward-to localhost:5000/api/webhooks/stripe
```

### Testing Stripe Integration

```bash
node test_stripe_connect.js
```

## Development

### Project Structure

```
src/
├── controllers/     # Request handlers
├── middleware/      # Express middleware
├── models/         # MongoDB schemas
├── routes/         # API routes
├── services/       # Business logic
├── utils/          # Utility functions
└── validators/     # Input validation

docs/               # API documentation
```

### Key Services

- **StripeConnectService**: Handles Stripe Connect operations
- **AgentsService**: Manages AI voice agents
- **PhoneNumberService**: Manages phone numbers
- **KnowledgeBaseService**: Handles knowledge base operations

### Testing

There is no automated test suite yet. The `test_*.js` and `seed_local_*.js` files in the project root are manual scripts that run against the database and services configured in `.env`, so point them at a development environment only:

```bash
node test_stripe_connect.js      # Stripe Connect onboarding flow
node seed_local_client.js        # seed a local client user
```

## Deployment

### Production Setup

1. Set `NODE_ENV=production` in your environment
2. Configure production MongoDB URI
3. Set up production Stripe keys
4. Configure webhook endpoints for your domain
5. Set up SSL certificates for HTTPS

### Environment Variables for Production

```env
NODE_ENV=production
MONGODB_URI=mongodb://your-production-db
STRIPE_SECRET_KEY=sk_live_your_live_key
STRIPE_PUBLISHABLE_KEY=pk_live_your_live_key
FRONTEND_URL=https://your-frontend-domain.com
```

## Security

- **JWT Authentication**: Secure token-based authentication
- **Role-based Access Control**: Granular permissions by user role
- **Webhook Verification**: All Stripe webhooks are signature-verified
- **Input Validation**: Request validation and XSS sanitisation on incoming bodies
- **Error Handling**: Centralized error handling with sanitized responses

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/new-feature`
3. Commit changes: `git commit -am 'Add new feature'`
4. Push to branch: `git push origin feature/new-feature`
5. Submit a pull request

## Support

For support and questions:
- Check the [documentation](docs/)
- Review the [Stripe Connect guide](STRIPE_CONNECT_DOCUMENTATION.md)
- Create an issue in the repository

## License

This project is licensed under the ISC License.