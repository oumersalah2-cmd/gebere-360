# Gebere 360 — Deployment Readiness Guide

## 1. Architecture Overview

- **Web Frontend (`apps/web`)**: Next.js 16 App Router (port `3001` in dev), Tailwind CSS, Lucide icons, Leaflet mapping. Proxies `/api/v1/*` requests via Next.js rewrites to `API_INTERNAL_URL` (default `http://127.0.0.1:5000`).
- **Backend API (`apps/api`)**: Node.js + Express 4, TypeScript, Prisma ORM, CORS, Helmet, Rate Limiter (port `5000`).
- **Shared Package (`packages/shared`)**: Canonical TypeScript types, agronomic constants, land area math, and financial calculators.
- **Database (`PostgreSQL`)**: Prisma schema in `apps/api/prisma/schema.prisma`. In local development, if PostgreSQL is unreachable or unconfigured, the API automatically falls back to a seeded in-memory store. In `NODE_ENV=production`, in-memory fallback and demo auth tokens are strictly disabled.

---

## 2. Environment Variables

### Frontend (`apps/web/.env.local`)
```bash
# Same-origin proxy rewrite (or full API base URL)
NEXT_PUBLIC_API_URL=/api/v1
# Server-side target for Next.js /api/v1/* rewrites
API_INTERNAL_URL=http://127.0.0.1:5000

# Supabase Public Keys
NEXT_PUBLIC_SUPABASE_URL=https://<your-project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-supabase-anon-key>
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<your-supabase-publishable-key>

# Development-only offline demo fallback (ignored in NODE_ENV=production)
NEXT_PUBLIC_DEMO_MODE=false
```

### Backend (`apps/api/.env`)
```bash
PORT=5000
NODE_ENV=production
API_PREFIX=/api/v1
FRONTEND_URL=https://app.gebere360.et

DATABASE_URL="postgresql://..."
SUPABASE_URL=https://<your-project-ref>.supabase.co
SUPABASE_ANON_KEY=<your-supabase-anon-key>
SUPABASE_SERVICE_ROLE_KEY=<your-supabase-service-role-key>
TELEGRAM_BOT_API_KEY=<bot-secret-key>
GEMINI_API_KEY=<optional-gemini-api-key>
```

---

## 3. Pre-Flight Verification Commands

```bash
npm install
npm run build:shared
npm run build:api
npm run build:web
npm run typecheck
npm run lint
npm run test
```

## 4. Production Deployment Checklist

1. Set `NODE_ENV=production`, real `DATABASE_URL`, `SUPABASE_*`, `FRONTEND_URL`, and `TELEGRAM_BOT_API_KEY` on the API host.
2. Run Prisma migrations against the target database (`npm run prisma:generate --workspace=apps/api` and `npx prisma migrate deploy` inside `apps/api`).
3. Verify `/api/v1/health` returns HTTP `200` with `database.isPrisma: true`.
4. Confirm demo bearer tokens are rejected with `401 Unauthorized` when `NODE_ENV=production`.

## Native mobile client integration

The iOS and Android clients use the same REST API, Supabase project and PostgreSQL records as the web app. Set the mobile API base URL to the public HTTPS API host followed by `/api/v1`. Check `GET /health` before testing sign-in. For local testing, use `http://10.0.2.2:5000/api/v1` on the standard Android emulator, `http://localhost:5000/api/v1` on the iOS simulator, or the development computer's LAN IP on a physical device. Use the mobile app's debug network configuration if the platform blocks local HTTP.

| Operation | Request relative to the API base |
| --- | --- |
| Register | `POST /auth/register` with `email`, `password`, and `fullName`. If `data.emailConfirmationRequired` is true, prompt the user to confirm their email and then sign in. |
| Sign in | `POST /auth/login` with `email` and `password`. Read `data.accessToken`, `data.refreshToken`, and `data.expiresIn` (seconds). |
| Restore a session | `POST /auth/refresh` with `refreshToken`. Run one refresh at a time and store the replacement token pair together. |
| Read the account | `GET /auth/me` for identity and role. Use `GET /users/me` for the profile. |
| Sign out | `POST /auth/logout` with the Bearer access token. This revokes the current session's refresh token. Discard the local tokens after success. Previously issued access tokens may remain valid until expiry. |

Store tokens in platform-backed secure storage and send protected requests with `Authorization: Bearer <accessToken>`. If a refresh fails because the session has expired, clear it and return to sign-in. Use a configured Supabase password-recovery callback for recovery and allowlist it in the Supabase project before testing on a device.

Start with `GET /farms`, `GET /land/records`, `GET /finance/summary`, `GET /marketplace/listings`, and `GET /notifications`. Browse `/api/v1/docs` on the API host for the available routes. Use an authenticated account in a development Supabase project to verify that farm records created on mobile also appear on the web.
