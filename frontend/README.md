# CallBrain - Web App

Web app for CallBrain, a white-label AI voice agent platform. Agencies resell Vapi or Retell AI voice agents to their own clients under their own brand and domain.

Built with Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4, shadcn/ui and TanStack Query. It talks to the Express API in [`../backend`](../backend).

## Portals

| Path | Who | What they do |
|---|---|---|
| `/admin` | Platform admin | Manage agencies, users, agency plans, platform email and webhook settings |
| `/agency` | Agency | Manage clients, client plans, AI provider keys, branding, custom domain, integrations |
| `/client` | Client | Build agents, knowledge bases and functions, manage phone numbers, view call logs and analytics, billing and credits |

Sign-up, login, email verification, invitations and password reset live at the top level (`/login`, `/register`, `/accept-invitation/[token]`, and so on).

## Getting started

Requires Node.js 18.18 or newer and a running backend.

```bash
cd frontend
npm install
cp .env.example .env.local   # then edit the values
npm run dev
```

The app runs at http://localhost:3000.

### Environment variables

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | Backend API base URL, including `/api/v1` |
| `NEXT_PUBLIC_PLATFORM_DOMAIN` | Hostname the platform itself is served from |
| `NEXT_PUBLIC_BASE_DOMAIN` | Parent domain; each agency gets a subdomain of it |
| `NEXT_PUBLIC_PLATFORM_URL` | Full URL of the platform |
| `NEXT_PUBLIC_CONTACT_URL` | Link used for "contact us" |
| `NEXT_PUBLIC_APP_ENV` | `development` or `production` |

### Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run dev:multi-tenant` | Dev server bound to `0.0.0.0` so `*.local` hostnames can be used to test agency domains |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint |

## How white-labelling works

`src/middleware.ts` runs on every page request. If the hostname is not the platform domain, it asks the backend whether that hostname belongs to an agency. Unknown hostnames get the 404 page. For known ones, `WhitelabelSettingsContext` loads the agency's logo, favicon, colours and theme, so clients see the agency's brand rather than the platform's.

To test this locally, add entries such as `my-agency.local` to your hosts file and run `npm run dev:multi-tenant`.

## Project structure

```
src/
  app/            Routes (admin, agency, client, auth pages)
  components/     Feature components, plus shadcn/ui primitives in components/ui
  hooks/api/      One TanStack Query hook per backend resource
  services/api/   Axios client and endpoint definitions
  contexts/       Auth and white-label settings
  constants/      Config, navigation, provider defaults
  types/          Shared TypeScript types
  middleware.ts   Tenant detection by hostname
```
