# Gebere360: Neon, Azure Container Apps and Vercel

Use Node 24.7 or later in the 24.x series. Run npm ci at the repository root. Do not put database credentials, signing keys or reset-mail credentials in Git, browser variables or image build arguments.

## Database

1. Select a Neon project and confirm its production branch, database and region. Use a separate test branch for verification. Create a restore point before upgrading existing data.
2. Supply the direct TLS connection as DIRECT_DATABASE_URL for migrations. Set NEON_HOST to the expected direct hostname. Use the pooled TLS URL as DATABASE_URL for the API. Both must point at the same branch and database.
3. From apps/api, run `DATABASE_URL="$DIRECT_DATABASE_URL" ../../node_modules/.bin/prisma migrate deploy` and then the equivalent `migrate status`. Never reset production. If tables already exist without migration history, stop and reconcile before proceeding.
4. For isolated testing only, after the API build set TEST_DATABASE_URL and run `node --test apps/api/src/tests/account.integration.cjs`. This creates and removes a synthetic account. Recovery mail is mocked.

Existing profile IDs and farm data are preserved. Existing external password hashes are not imported. Accounts without credentials need an audited identity verification and enrollment process; do not attach credentials to existing accounts based on email alone. Public registration gives farmer or buyer access only. Admins grant staff roles after verification. Never promote an unverified email.

## Azure

Create a Container Apps environment and a registry in the selected subscription and resource group. Configure an app with external HTTPS ingress to port 5000, a managed identity with registry pull rights, and a health probe on /api/v1/health. Use a single active revision. Configure secret references for DATABASE_URL and JWT_SECRET (at least 32 random bytes, e.g. openssl rand -hex 32). Set NODE_ENV=production, PORT=5000 and FRONTEND_URL to the exact HTTPS production Vercel origin without trailing slash. Do not enable demo mode.

Build from the repository root with apps/api/Dockerfile. For releases to an existing app, authenticate Azure CLI, select the subscription, set AZURE_RESOURCE_GROUP, AZURE_REGISTRY, AZURE_CONTAINER_APP and the direct migration variables above. Run `bash scripts/release-azure.sh` from a clean checkout. This runs a remote registry build, applies pending migrations and updates the app image. Verify the active revision matches the intended commit and check the health and auth status responses before directing real users to the release.

## Vercel

Import the GitHub repository, select Next.js, use apps/web as root, include files outside the root and use Node 24.x. Set API_INTERNAL_URL to the public HTTPS Azure API origin without a path. Set NEXT_PUBLIC_API_URL=/api/v1 and NEXT_PUBLIC_DEMO_MODE=false. Build with npm run build. Redeploy after changes to API_INTERNAL_URL. Set the final Vercel origin in the Azure app. Test /api/v1/health through the web origin, expecting postgresql-connected, and /api/v1/auth/status, expecting authConfigured=true with demoTokensAllowed=false. Verify registration, a new plot, page reload, login, order planning and logout with authorized test data.

## Sessions and recovery

Browser requests use the same-origin proxy and X-Gebere-Client: web. Access JWTs expire after 15 minutes; rotating refresh credentials are HttpOnly cookies. Native clients omit that header, send the accessToken as a Bearer token and exchange refreshToken via POST /auth/refresh. Logout revokes the session. Password reset invalidates all sessions. Session records expire after 30 days.

Configure RESET_MAIL_URL as a trusted HTTPS transactional mail gateway and RESET_MAIL_TOKEN as its private bearer credential. It receives JSON {email, resetUrl} and must deliver the link only to that address. No email is sent without this configuration. Registration does not verify email ownership. Do not enable partner services without their separate approval and configuration.
