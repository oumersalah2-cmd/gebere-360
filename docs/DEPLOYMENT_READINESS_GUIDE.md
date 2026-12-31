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

Browser requests use the same-origin proxy and `X-Gebere-Client: web`. Access tokens expire after 15 minutes. Browsers use rotating HttpOnly cookies for refresh. Native clients omit that header, send the access token as a Bearer token and exchange the refresh token via `POST /auth/refresh`. Logout revokes the current session. Sessions expire after 30 days. A password change signs out all devices.

### Enable reset email on gebere360.pro.et

The site can offer Google recovery while email is off. `/api/v1/auth/status` reports the two settings separately as `googleRecoveryConfigured` and `recoveryConfigured`. A configured provider still needs an inbox test. Keep `FRONTEND_URL=https://gebere360.pro.et`. Never share a password, reset link, verification code or API key in chat, Git or screenshots.

1. In Brevo, [verify a sender](https://help.brevo.com/hc/en-us/articles/208836149-Create-a-new-sender-From-name-and-From-email) called Gebere 360 using an inbox you control. Complete the email code check if prompted. Confirm that the account can send transactional mail. Prefer an authenticated domain for production. The sender can use a different domain from the website.
2. For a dedicated Gebere account, set **Settings → Transactional emails → Retention rules → Never store previews** before sending the first reset. This protects links in future messages. Check the effect on other applications before changing a shared account. See [Brevo’s retention rules](https://help.brevo.com/hc/en-us/articles/4415743225746-Configure-a-custom-retention-period-for-your-transactional-logs-and-email-previews).
   Disable link tracking where available. If the only option is **Anonymous email tracking**, select **Yes**. Brevo still counts opens and clicks in that mode. Check the received link for redirects and confirm the reset page receives its fragment without copying the link into any diagnostic tool.
3. In **SMTP & API → API keys & MCP**, [create a dedicated API key](https://help.brevo.com/hc/en-us/articles/40159485019794-Create-and-manage-your-API-keys). The account owner may need to verify a phone number in Brevo even with a verified sender. Choose **Restricted**. Under **Transactional email** choose the narrowest permission that allows sending. In the December 2026 dashboard, **All** for that one category allows sending and also grants template, blocklist and log management. Leave all other categories at **None**. Never select full account access.
   In the [Azure portal](https://portal.azure.com/), open the container app `gebere360-api`. Under **Secrets**, save the key as `brevo-api-key`. Keep it out of the web app, command line and repository. Record the expiry date separately. The Brevo form also warns that 90 days of inactivity can expire the key. Retest delivery after long breaks.
4. Under **Revisions and replicas**, create a revision from the active one. Edit the container’s **Environment variables**. Set `BREVO_API_KEY` to [reference the secret](https://learn.microsoft.com/azure/container-apps/manage-secrets) named `brevo-api-key`. Set `RESET_MAIL_FROM` to the exact verified email address alone. Leave `RESET_MAIL_URL` unset. Keep the existing image, other secrets and scale settings. Deploy the revision. The script below offers an alternative for this step.
5. Use [Forgot password](https://gebere360.pro.et/auth/reset) with a password test account and an inbox you control. Check for **Delivered** in [Brevo’s logs](https://help.brevo.com/hc/en-us/articles/360021533839-Manage-your-transactional-logs-and-email-previews) without opening message previews. Check the inbox and spam folder as well. The generic reply protects account privacy and cannot confirm delivery. Verify that the link opens on the correct domain, works once within 15 minutes and fails after saving. Confirm that the old password and old sessions fail, then sign in with the new password.

**Optional Azure CLI setup for step 4.** Run from the repository root with Azure CLI signed in to the production subscription, the Container Apps commands, Bash, curl and jq available. Replace the example with the verified address.

```bash
export RESET_MAIL_FROM='verified@example.org'
bash scripts/enable-brevo.sh --check
bash scripts/enable-brevo.sh --apply
```

The check reads Azure configuration without requesting secret values. Apply binds the existing secret and sender on the production API and checks the public email and Google recovery flags. It sends no messages. If either check fails, inspect the active revision before making further changes. After rotating the value of an existing secret, restart the active revision to pick up the new value.

Choose only one mail transport. A configured HTTPS gateway takes precedence over Brevo, then Resend. The gateway needs `RESET_MAIL_URL` and a private bearer credential in `RESET_MAIL_TOKEN`. It receives JSON `{email, resetUrl}` and must deliver the link only to that address. For Resend, leave the gateway and Brevo variables unset and supply `RESEND_API_KEY` as a secret and `RESET_MAIL_FROM` as a verified sender.

### Google sign-in on the branded domain

Apply the Google sign-in migration before enabling the feature. In Google Auth Platform, create a Web application client and add `https://gebere360.pro.et` to Authorized JavaScript origins. Add the Vercel address only if you intend to enable Google there. Configure the app audience and its test users or publish the app as appropriate. Set the public client ID as Azure's `GOOGLE_CLIENT_ID` environment variable. The Google Identity Services button verifies ID tokens on the API using a short-lived, single-use browser challenge. This flow does not need a client secret or a redirect URI.

For an existing account, open [Profile](https://gebere360.pro.et/profile) in a signed-in browser or [sign in with a password](https://gebere360.pro.et/auth/login?next=profile). Under **Account Session & Security**, tap the Google button even if your name already appears. Select the same email address in the Google window. Wait for **Google is connected to this account.** Reload and confirm the connection persists. Keep this session open while testing **Continue with Google** in a different browser profile. Check that it returns to the correct account and role before signing out. Choosing an unrelated new Google identity at login creates a new farmer profile.

**Forgotten passwords.** Google recovery uses a separate verification request. It never creates a login session or connects an account. A password account previously connected to Google needs the same Google identity and email. An unlinked farmer can also verify the exact Gmail address used to register. An unlinked administrator, staff member or buyer needs an existing session to connect Google or access to the verified reset email channel. An account created solely through Google should sign in with Google. Registration alone does not verify email ownership. Do not change roles or edit account credentials to bypass verification.

## Crop checks and marketplace demo

The symptom examples use a reference lookup. They do not run computer vision. To enable uploaded photos, store a Gemini API key in an Azure Container Apps secret and bind it to `GEMINI_API_KEY` on the API container. Preserve the secret reference when replacing the container configuration. Keep the key out of Vercel, Git, logs and client code. Verify that sending the chosen test photo to the provider is authorized. Test a JPEG through the web interface and check for an image assessment. A 503 response means the provider is unavailable. A successful symptom lookup does not verify the photo service.

Use isolated test data to demonstrate active listings, buyer offers and seller inquiry status. Draft and sold lots do not accept offers. The marketplace records inquiries and does not process payments. Verify the expense breakdown using a known farm area, select a different season, and switch back to confirm that totals follow the filters.

### Enable Gemini in Azure

1. In [Google AI Studio](https://aistudio.google.com/apikey), create a project-specific key for Gebere. Review usage limits before enabling billing.
2. In Azure Container Apps, open `gebere360-api`, then Security → Secrets → Add. Save the value as `gemini-api-key`.
3. Under App → Containers → Environment variables, add `GEMINI_API_KEY`, choose Reference a secret, select `gemini-api-key`, and save a new revision. Never enter the value as plain text in the container configuration. The default model is `gemini-3.5-flash-lite`. Set `GEMINI_MODEL` only to override it.
4. Check the active revision and run `node scripts/check-vision.mjs`. This sends the repository coffee photo to the live API and Gemini when configured. Confirm the result in the browser with a separate plant close-up. A configured status alone does not verify a valid key or remaining quota.
5. For quota errors, check AI Studio usage and limits. For authorization errors, check the project and key restrictions. Never paste credentials into screenshots or logs.
