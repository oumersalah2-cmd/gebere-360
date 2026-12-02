# Gebere 360 (`gebere-vision-ai-platform`)

Integrated AgriTech platform for Ethiopian smallholder farmers, cooperatives, and agronomists — featuring farm/plot management, ETB financial tracking, regulatory crop-protection search, B2B marketplace, and Gebere Vision AI crop diagnostics in English, Afaan Oromoo, and Amharic.

## Monorepo Structure

- `packages/shared` (`@gebere/shared`) — shared domain types, Zod validation schemas, land area geometry, and financial math utilities.
- `apps/api` (`@gebere/api`) — Express + TypeScript REST API (`/api/v1`) with Prisma ORM (`apps/api/prisma/schema.prisma`) and Supabase auth verification.
- `apps/web` (`@gebere/web`) — Next.js 16 + React 19 web application.

## Getting Started

```bash
# 1. Install all workspace dependencies
npm install

# 2. Build shared package (also runs automatically via predev)
npm run build:shared

# 3. Start API (http://localhost:5000/api/v1) and Web (http://localhost:3001)
npm run dev
```

### Environment Variables

- Copy `apps/api/.env.example` to `apps/api/.env` for PostgreSQL/Supabase credentials (falls back to an in-memory store in local development when `DATABASE_URL` is unset or still uses placeholder text).
- Copy `apps/web/.env.example` to `apps/web/.env.local` to configure `NEXT_PUBLIC_API_URL` and Supabase keys.

## Useful Scripts

- `npm run dev` — builds `@gebere/shared` and starts both API (`:5000`) and Web (`:3001`) dev servers.
- `npm run dev:web` / `npm run dev:turbo --workspace=apps/web` — start only the web frontend (Webpack by default for cross-platform stability, or Turbopack via `dev:turbo`).
- `npm run build` — compiles `packages/shared`, generates Prisma client & builds `apps/api`, and builds `apps/web`.
- `npm run typecheck` — runs `tsc --noEmit` across all workspaces.
- `npm run test` — runs unit and integration tests across `@gebere/shared`, `@gebere/api`, and `@gebere/web`.
