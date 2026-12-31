# Gebere 360

Gebere 360 helps Ethiopian farmers map plots, compare soil tests with national pH estimates, plan input purchases and record harvests. The KAMA demonstration connects these steps to cooperative receipts and an EABC dashboard. It uses simulated pilot records.

[Try the sample plot](https://gebere360.pro.et/demo) · [Three-minute KAMA walkthrough](docs/KAMA_DEMO.md)

[Review the project and research gaps](docs/PROJECT_REVIEW.md) · [Open the live site](https://gebere360.pro.et/) · [Deployment guide](docs/DEPLOYMENT_READINESS_GUIDE.md)

## Run locally

From the repository root, using Node.js 24.7+ and npm:

```sh
npm ci
npm run dev
```

Open [the web app](http://localhost:3001). To check both the web proxy and the API, open the [health endpoint](http://localhost:3001/api/v1/health). The development API uses in-memory sample records when PostgreSQL is unconfigured. Restarting the API clears local changes to those records.

For a local demo login, enable `NEXT_PUBLIC_DEMO_MODE=true` in `apps/web/.env.local` without a database and restart the dev command. For real login and persistence, configure the app-specific [web settings](apps/web/.env.example) and [API settings](apps/api/.env.example) with your development PostgreSQL URL and a private random JWT_SECRET (32 bytes or more).

## Crop diagnosis human review pilot

Gebere Vision AI can send uncertain photo checks for private staff review with the user's permission. Authorized administrators access the review queue through Profile; signed-in farmers can refresh their case status, and guests keep a private review receipt. See the [vision reliability and review guide](docs/VISION_VERIFICATION.md) for the migration, privacy safeguards, and required staging tests.

## Input planning pilot

Before using PostgreSQL, review pending migrations and run `npx prisma migrate deploy` from `apps/api` with the intended database configured. The planning tables use row-level security without public policies; use a trusted server-side database owner for Prisma. Never expose its credentials to the browser.

1. Open Input Planning (`/planning`) with a saved plot. Confirm location, crop, previous crop and season. Save tentative kilograms by product or confirm a pre-order request. Editing replaces the same plot/year/season, not a second order. Deleting the plot deletes its plans.
2. Open EABC dashboard as a trusted administrator (database profile role `admin`) or the default development demo user with in-memory storage. Administrators can see all submitted soil profiles. Use synthetic records for demonstrations.
3. Enter stock allocated to each product/crop/season/district, not the entire warehouse balance. Supply prior tentative volume and resulting purchases for a comparable period. With three matching annual history entries the forecast fits a zero-intercept linear regression on prior intent and sales; otherwise it uses the current record's conversion ratio or 100% without history. The conversion fraction is capped at one. Use consistent district and product spellings. Map centers are optional district coordinates, not farm GPS. The map requests OpenStreetMap tiles.
4. For advice, enter a dated soil test and select soil review only or include inputs. An administrator transcribes a qualified agronomist's assessment and product rates in the review queue. Refresh the farmer view and edit the plan to apply the area-scaled quantities. Review costs before confirming. Recheck advice after plot changes.

5. In EABC operations, approve or reject requests. Approval locks the plan but does not reserve inventory. Verify actual payment and handover independently before fulfillment. Fulfillment deducts every line atomically and removes it from open demand. Rejected plans can be revised. Decisions create in-app notifications. Plot deletion cascades to plans, so these are not accounting records.

Assign agronomists via database profile role `agronomist`, not self-registration. They see the review queue without access to stock or other farmers' input lines. Review before order approval. The bundled EthioSIS map provides a pH estimate. Product rates come from the saved review. The map cannot determine a fertilizer or lime dose by itself.

### Optional partner gateway

Disabled by default. Only enable for an authenticated production API backed by PostgreSQL. Configure the server-only HTTPS `PLANNING_GATEWAY_URL` without a trailing slash, `PLANNING_GATEWAY_TOKEN` and comma-separated `PLANNING_SERVICES`. The gateway is an external dependency, not an existing EABC endpoint. It must authenticate the bearer token, enforce permissions, and implement these JSON POST routes:

- `/inventory`: given region, zone, woreda, year, season, crop, kind and product, return stock, priorIntent and priorSales in kg plus optional center [latitude,longitude]. Manual confirmation imports the snapshot; fulfillment does not write back to an ERP.
- `/soil`: authorize userId, plotId and sample ownership. Receive sample and plot coordinates after consent. Return type, source, ISO date, ph, organic percentage and nitrogen/phosphorus/potassium strings with units. Distinguish mapped estimates from lab results. Never treat an estimate as a validated prescription.
- `/sms`: resolve userId to a verified, opted-in number, deduplicate idempotencyKey, send message and return JSON. Delivery is best effort after commit.
- `/checkout`: price approved order lines independently, deduplicate by idempotencyKey and return an HTTPS url matching `PLANNING_CHECKOUT_ORIGIN`. This is a hosted checkout handoff only; no automated reconciliation or payment confirmation.

Validate providers in a separate staging deployment before enabling them with real farmer data.

## Where to work

| Workspace | Responsibility |
| --- | --- |
| [apps/web](apps/web/src) | Next.js pages and components. Pages use the [API client](apps/web/src/lib/api-client.ts) for application data. Login and registration use the Gebere360 API. |
| [apps/api](apps/api/src) | Express middleware, authentication, and feature routes under `/api/v1`. Database models and migrations live in [prisma](apps/api/prisma). |
| [packages/shared](packages/shared/src) | Types, Zod schemas, land measurement and financial calculations used across the apps. |

For a first change, see the [contributor guide](CONTRIBUTING.md). For hosting, see the [deployment guide](docs/DEPLOYMENT_READINESS_GUIDE.md).
