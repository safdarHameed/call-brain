# CallBrain

A white-label platform for AI voice agents. Agencies use CallBrain to sell AI phone agents to their own clients under their own name, logo and domain, without building the technology themselves.

An AI voice agent answers and makes phone calls for a business: it talks to callers, answers questions from a knowledge base, books appointments and logs every call.

## Who uses it

| Role | What they do |
|---|---|
| **Platform admin** | Runs the platform, manages agencies and sells them subscription plans |
| **Agency** | Connects its own Vapi or Retell AI account, sets its branding and custom domain, creates pricing plans and manages its clients |
| **Client** | Builds voice agents, knowledge bases and custom functions, connects phone numbers, and reviews call logs, analytics and billing |

Clients only ever see the agency's brand. Payments flow through Stripe Connect: clients pay the agency, and agencies pay the platform.

## How it works

1. An agency signs up, adds its Vapi or Retell AI API key, and sets its logo, colours and domain.
2. The agency creates client plans (monthly minutes, agent and phone-number limits) and invites clients.
3. A client logs in to the agency-branded dashboard, builds an agent, attaches a knowledge base and a Twilio phone number, and optionally connects Google Calendar or GoHighLevel for booking.
4. The agent handles real calls. When a call ends, the platform records usage against the client's plan (then against purchased credits), saves the recording and transcript, runs post-call analysis and syncs the result to the CRM.

## Repository layout

| Folder | What it is | Stack |
|---|---|---|
| [`backend/`](backend) | REST API, webhooks, billing and provider integrations | Node.js, Express, MongoDB (Mongoose), JWT |
| [`frontend/`](frontend) | Admin, agency and client web app | Next.js 15, React 19, TypeScript, Tailwind CSS 4, shadcn/ui, TanStack Query |

Each folder has its own README with full setup details.

## Quick start

You need Node.js 18.18 or newer and a MongoDB database.

```bash
git clone git@github.com:safdarHameed/call-brain.git
cd call-brain

# 1. Backend (http://localhost:5000)
cd backend
npm install
cp .env.example .env          # fill in MongoDB, JWT and Stripe values
npm run dev

# 2. Frontend (http://localhost:3000), in a second terminal
cd frontend
npm install
cp .env.example .env.local    # point NEXT_PUBLIC_API_BASE_URL at the backend
npm run dev
```

Create the first admin user from the `backend` folder:

```bash
ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD='a-strong-password' node create_admin_user.js
```

## Integrations

| Service | Used for |
|---|---|
| Vapi, Retell AI | The voice agents themselves (each agency brings its own account) |
| Twilio | Phone numbers and SIP trunks (each client brings its own account) |
| Stripe Connect | Agency and client subscriptions, credit purchases |
| GoHighLevel, Google Calendar | Appointment booking and CRM sync |
| SendGrid, Mailgun, Gmail, SMTP | Platform and agency-branded email |
| Vercel | Attaching agency custom domains |

## Configuration and secrets

All configuration is read from environment variables. `backend/.env.example` and `frontend/.env.example` list every variable with placeholder values; real `.env` files are ignored by git and must never be committed. Vapi, Retell and Twilio keys are not environment variables: agencies and clients enter them in the app.
