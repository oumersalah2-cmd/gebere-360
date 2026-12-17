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

## Input planning pilot

Before using PostgreSQL, review pending migrations and run `npx prisma migrate deploy` from `apps/api` with the intended database configured. The planning tables use row-level security without public policies; use a trusted server-side database owner for Prisma. Never expose its credentials to the browser.

1. Open Input Planning (`/planning`) with a saved plot. Confirm location, crop, previous crop and season. Save tentative kilograms by product or confirm a pre-order request. Editing replaces the same plot/year/season, not a second order. Deleting the plot deletes its plans.
2. Open EABC dashboard as a trusted administrator (Supabase app metadata role `admin`) or the default development demo user with in-memory storage. Administrators can see all submitted soil profiles. Use synthetic records for demonstrations.
3. Enter stock allocated to each product/crop/season/district, not the entire warehouse balance. Supply prior tentative volume and resulting purchases for a comparable period. Without history the forecast counts all intentions. Use consistent district and product spellings. Map centers are optional district coordinates, not farm GPS. The map requests OpenStreetMap tiles.
4. For advice, enter a dated soil test and select soil review only or include inputs. An administrator transcribes a qualified agronomist's assessment and product rates in the review queue. Refresh the farmer view and edit the plan to apply the area-scaled quantities. Review costs before confirming. Recheck advice after plot changes.

Requests do not collect payment, decrement stock or reach an external EABC system. The demand estimate is a baseline, not a trained model. No laboratory feed or validated local agronomic rules are bundled.

## Where to work

| Workspace | Responsibility |
| --- | --- |
| [apps/web](apps/web/src) | Next.js pages and components. Pages use the [API client](apps/web/src/lib/api-client.ts) for application data. Login and registration use Supabase Auth. |
| [apps/api](apps/api/src) | Express middleware, authentication, and feature routes under `/api/v1`. Database models and migrations live in [prisma](apps/api/prisma). |
| [packages/shared](packages/shared/src) | Types, Zod schemas, land measurement and financial calculations used across the apps. |

For a first change, see the [contributor guide](CONTRIBUTING.md). For hosting, see the [deployment guide](docs/DEPLOYMENT_READINESS_GUIDE.md).
