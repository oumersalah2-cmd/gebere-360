# Gebere360 repository audit

Baseline commit 7abf7f1. Local runtime Node 24.21.0 and npm 11.19.0. Findings below distinguish source inspection from executed checks.

| Area | Classification | Evidence and impact |
| --- | --- | --- |
| Workspace | PARTIALLY WORKING | Root npm scripts build shared TypeScript before the API and web app. The API dev command compiles once. The supervisor only terminates siblings on failure, so a normal child exit can leave a partial stack running. The reported Next.js exit still needs reproduction. |
| Authorization | SECURITY ISSUE | Both required and optional authentication in apps/api/src/middleware/auth.ts take the verified account's role from user-editable Supabase user metadata. A verified identity does not establish a privileged role. |
| Database startup | SECURITY ISSUE | server.ts listens before checking the database. Missing configuration enables the in-memory store in production. Successful database initialization also calls a seeder that creates a demo account and supplier listings. |
| Sessions | PARTIALLY WORKING | Browser registration calls Supabase directly while the API provides another registration route. The browser calls updateProfile only when signup returns a session. Email confirmation and profile creation need separate end-to-end checks. Stale demo-mode local storage can select a demo token in a production browser. |
| Farm and land | NEEDS VERIFICATION | API routes, Prisma models, a polygon drawer and shared calculation tests exist. The test environment explicitly selects memory storage. Passing those tests cannot establish persistence or isolation on PostgreSQL. |
| Crops and finance | PARTIALLY WORKING | Expense, harvest and activity models exist. The crop router has a static data module. The schema lacks distinct crop-season and general income models. Recharts is absent from web dependencies. |
| Marketplace and diagnosis | NEEDS VERIFICATION | Listing, inquiry and diagnosis log models and API routers exist. Image storage, ownership, service outages and mobile camera behavior require end-to-end verification. |
| Soil, knowledge and administration | MISSING | No dedicated soil, knowledge or admin router or page appears in the baseline. No soil-test, educational-content or audit-log Prisma model exists. |
| Notifications | PARTIALLY WORKING | Notification model and router exist. Delivery for each requested event and a dedicated notifications page remain unverified. |
| Deployment | BROKEN | API runner Docker stage copies shared/dist but omits shared/package.json, which supplies the workspace package entry point. Web production startup hard-codes port 3001. |
| Migrations | NEEDS VERIFICATION | Three checked-in SQL migrations exist. A fresh PostgreSQL replay and upgrade of populated records are outstanding. |
| Web tests | WORKING | Six navigation and dictionary assertions passed from apps/web. Several assertions use reconstructed navigation logic. These do not exercise the actual responsive interface. |
| External services | NEEDS VERIFICATION | No configured deployment or test tenant was supplied with the checkout. Live Supabase auth, Render readiness and Gebere Vision responses remain unverified. |

No production database was accessed. The historical 59-test result is not evidence for this revision.

## Local repairs and checks

- Clean npm install succeeded. npm reported 20 dependency advisories (7 moderate, 11 high, 2 critical). Dependency remediation and production reachability analysis remain open.
- The shared package built. All 26 shared tests, 77 API tests (including two new role-trust checks), and six web tests passed in their respective suites. Alice/Bob farm read, update and delete isolation passed against the memory store.
- Database initialization now precedes listening. Production startup with missing database configuration returned exit code 1. Automatic registry seeding is restricted to development.
- Verified-account middleware now accepts administrator status only from Supabase app metadata. The existing admin role editor writes the profile table. Synchronizing administrator assignments and revocations across those authorities remains open.
- The root supervisor now stops the sibling process when one child exits. With npm run dev both services stayed up until interrupted. A spontaneous Next.js exit was not reproduced.
- The API runtime image now includes the shared package manifest. Image build and container startup remain unverified.
- Browser auth clients are created on demand, configured through public environment variables. Production browser token selection ignores demo tokens and mode flags. Login, refresh and logout with a configured Supabase tenant still require verification.
