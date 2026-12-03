# Gebere360

Gebere360 helps Ethiopian farmers register farms and plots, measure land, track expenses and harvests, and list agricultural products. The current implementation and outstanding work are recorded in the [technical audit](docs/TECHNICAL_AUDIT.md).

## Run locally

From the repository root, using Node.js 24 and npm:

```sh
npm ci
npm run dev
```

Open [the web app](http://localhost:3001). To check both the web proxy and the API, open the [health endpoint](http://localhost:3001/api/v1/health). The development API uses in-memory sample records when PostgreSQL is unconfigured. Restarting the API clears local changes to those records.

For a local demo login, copy the web environment example to `apps/web/.env.local` and restart the dev command. For real login and persistence, configure the app-specific [web settings](apps/web/.env.example) and [API settings](apps/api/.env.example) with your development Supabase project.

## Where to work

| Workspace | Responsibility |
| --- | --- |
| [apps/web](apps/web/src) | Next.js pages and components. Pages use the [API client](apps/web/src/lib/api-client.ts) for application data. Login and registration use Supabase Auth. |
| [apps/api](apps/api/src) | Express middleware, authentication, and feature routes under `/api/v1`. Database models and migrations live in [prisma](apps/api/prisma). |
| [packages/shared](packages/shared/src) | Types, Zod schemas, land measurement and financial calculations used across the apps. |

For a first change, see the [contributor guide](CONTRIBUTING.md). For hosting, see the [deployment guide](docs/DEPLOYMENT_READINESS_GUIDE.md).
