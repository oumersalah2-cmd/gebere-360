# Gebere360: Neon, Azure Container Apps and Vercel

Use Node 24.7 or later in the 24.x series. Run npm ci at the repository root. Do not put database credentials, signing keys or reset-mail credentials in Git, browser variables or image build arguments.

## Database

1. Select a Neon project and confirm its production branch, database and region. Use a separate test branch for verification. Create a restore point before upgrading existing data.
2. Supply the direct TLS connection as DIRECT_DATABASE_URL for migrations. Set NEON_HOST to the expected direct hostname. Use the pooled TLS URL as DATABASE_URL for the API. Both must point at the same branch and database.
3. From apps/api, run `DATABASE_URL="$DIRECT_DATABASE_URL" ../../node_modules/.bin/prisma migrate deploy` and then the equivalent `migrate status`. Never reset production. If tables already exist without migration history, stop and reconcile before proceeding.
4. For isolated testing only, after the API build set TEST_DATABASE_URL and run `node --test apps/api/src/tests/account.integration.cjs`. This creates and removes a synthetic account. Recovery mail is mocked.

Existing profile IDs and farm data are preserved. Existing external password hashes are not imported. Accounts without credentials need an audited identity verification and enrollment process; do not attach credentials to existing accounts based on email alone. Public registration gives farmer or buyer access only. Admins grant staff roles after verification. Never promote an unverified email.

If direct PostgreSQL access is blocked, use `node scripts/neon-bootstrap.mjs` **only for a new, empty neondb**. Verify the selected Neon project and branch, review the SQL, and run the entire output in the SQL editor. It applies the migration files and records their SHA-256 checksums in one transaction. Verify the final counts against the migration directory and expected schema. For existing databases use Prisma, never this bootstrap.

## Azure

For initial deployment, load `infra/azure.json` into Azure Custom deployment in the dedicated resource group. This template uses Consumption with zero to two replicas and omits the Azure Monitor destination unsupported on Express environments. Supply the pooled URL and a unique random signing key as secure parameters. Keep the key in an approved secret store if needed for future redeployments. Set the frontend origin once assigned. The template pins a published API commit and assumes anonymous image pulls work. Check image visibility before use. If the package is private, configure registry authentication before deployment.

The Publish Gebere360 API workflow builds and smoke-tests the container on main before pushing ghcr.io/oumersalah2-cmd/gebere360-api tagged with the full commit SHA. For a private package, configure Azure Container Apps to pull from ghcr.io with a GitHub username and a read:packages classic token stored as an Azure registry secret. The temporary Actions token is only for publishing. Never put registry credentials in Git or frontend variables.

Use the rg-gebere360-prod resource group, app gebere360-api, external HTTPS ingress to port 5000 and a health probe on /api/v1/health. Use a single active revision. Configure secret references for DATABASE_URL and JWT_SECRET (at least 32 random bytes, e.g. openssl rand -hex 32). Set NODE_ENV=production, PORT=5000 and FRONTEND_URL to the exact HTTPS production Vercel origin without a trailing slash. Do not enable demo mode. Apply migrations before initial startup.

For later releases, authenticate Azure CLI and Docker to GHCR, select the subscription, set AZURE_RESOURCE_GROUP, AZURE_CONTAINER_APP and the direct migration variables above. Run `bash scripts/release-azure.sh` from a clean checkout of a published commit. It checks the manifest, migrates and updates the app. Confirm the active revision matches the intended image before relying on the health responses.

## Vercel

Import the GitHub repository, select Next.js, use apps/web as root, include files outside the root and use Node 24.x. Set API_INTERNAL_URL to the public HTTPS Azure API origin without a path. Set NEXT_PUBLIC_API_URL=/api/v1 and NEXT_PUBLIC_DEMO_MODE=false. Build with npm run build. Redeploy after changes to API_INTERNAL_URL. Set the final Vercel origin in the Azure app. Test /api/v1/health through the web origin, expecting postgresql-connected, and /api/v1/auth/status, expecting authConfigured=true with demoTokensAllowed=false. Verify registration, a new plot, page reload, login, order planning and logout with authorized test data.

## Sessions and recovery

Browser requests use the same-origin proxy and X-Gebere-Client: web. Access JWTs expire after 15 minutes; rotating refresh credentials are HttpOnly cookies. Native clients omit that header, send the accessToken as a Bearer token and exchange refreshToken via POST /auth/refresh. Logout revokes the session. Password reset invalidates all sessions. Session records expire after 30 days.

Configure RESET_MAIL_URL as a trusted HTTPS transactional mail gateway and RESET_MAIL_TOKEN as its private bearer credential. It receives JSON {email, resetUrl} and must deliver the link only to that address. No email is sent without this configuration. Registration does not verify email ownership. Do not enable partner services without their separate approval and configuration.

## Crop checks and marketplace demo

The symptom examples use a reference lookup. They do not run computer vision. To enable uploaded photos, store a Gemini API key in an Azure Container Apps secret and bind it to `GEMINI_API_KEY` on the API container. Preserve the secret reference when replacing the container configuration. Keep the key out of Vercel, Git, logs and client code. Verify that sending the chosen test photo to the provider is authorized. Test a JPEG through the web interface and check for an image assessment. A 503 response means the provider is unavailable. A successful symptom lookup does not verify the photo service.

Use isolated test data to demonstrate active listings, buyer offers and seller inquiry status. Draft and sold lots do not accept offers. The marketplace records inquiries and does not process payments. Verify the expense breakdown using a known farm area, select a different season, and switch back to confirm that totals follow the filters.

### Enable Gemini in Azure

1. In [Google AI Studio](https://aistudio.google.com/apikey), create a project-specific key for Gebere. Review usage limits before enabling billing.
2. In Azure Container Apps, open `gebere360-api`, then Security → Secrets → Add. Save the value as `gemini-api-key`.
3. Under App → Containers → Environment variables, add `GEMINI_API_KEY`, choose Reference a secret, select `gemini-api-key`, and save a new revision. Never enter the value as plain text in the container configuration. The default model is `gemini-3.5-flash-lite`. Set `GEMINI_MODEL` only to override it.
4. Check the active revision and run `node scripts/check-vision.mjs`. This sends the repository coffee photo to the live API and Gemini when configured. Confirm the result in the browser with a separate plant close-up. A configured status alone does not verify a valid key or remaining quota.
5. For quota errors, check AI Studio usage and limits. For authorization errors, check the project and key restrictions. Never paste credentials into screenshots or logs.

## Human review and crop-protection launch checklist

Apply the diagnosis-review and crop-protection-review Prisma migrations to a
staging copy before production. Take a database backup and review the resulting
registry/listing visibility. The crop-protection migration deliberately clears
legacy verification flags: a previously imported product or submitted dealer
license is not proof of current registration or authorization. It retains the
records for review rather than deleting them.

1. Sign in with an account whose database profile has the admin role, using the
   existing controlled admin provisioning process. Never grant that role through
   public registration.
2. From Profile, open **Crop protection registry and dealer review** (or
   `/admin/crop-protection`). Obtain the current official product registration
   and approved label from the competent authority; independently verify the
   registration, crops, target problems, application instructions, precautions,
   and pre-harvest intervals. Enter the actual evidence reference and publish
   only the independently confirmed record. No demo catalogue is seeded in
   production. Do not use synthetic fixtures or unverifiable labels as real data.
3. Submit a supplier listing from a separate account. It stays private until
   another authorized admin verifies the supplier's current credentials with the
   issuing authority and saves the decision and evidence reference. Changes to
   credentials invalidate approval; withdrawn products and suppliers are hidden.
4. Sign in as a separate buyer, open a verified active offer, and explicitly
   consent to sharing contact details. Sending creates a private database inquiry
   and an in-app notification atomically. The supplier can see and mark the
   inquiry read or responded. This does not send an SMS or promise a response.
5. Open `/admin/diagnosis-reviews` to review uncertain crop diagnoses with a
   qualified agricultural advisor. Only confirmed assessments are returned as
   human-reviewed. Private photos expire and are purged at startup and every
   hour while the API runs. Keep at least one replica running or arrange a
   separately monitored, scheduled cleanup when using scale-to-zero. Never
   treat review submissions as consent to train a model.
6. Configure the trusted HTTPS reset-mail gateway and private bearer token in
   Azure secrets, and set `FRONTEND_URL` to the exact HTTPS production web
   origin. Check `/api/v1/auth/status` for `passwordResetConfigured: true`.
   This checks configuration only; test delivery to an authorized inbox,
   one-time redemption, expired/reused token rejection, and session revocation
   before opening password recovery to users. Do not log reset links or tokens.

Run `npm test`, `npm run typecheck`, `npm run lint`, and `npm run build`.
For database integration tests, provision a disposable PostgreSQL database with
all migrations applied and set `TEST_DATABASE_URL`; run
`node --test apps/api/src/tests/*.integration.cjs` after building, using
only synthetic users,
products, licenses, and inquiries. Test both non-admin and admin authorization,
pending vs approved catalogue visibility, review rejection, cross-account
inquiry isolation, and provider failure paths. Do not point integration tests
at production.
