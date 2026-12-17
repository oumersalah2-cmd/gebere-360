#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
: "${AZURE_RESOURCE_GROUP:?Set AZURE_RESOURCE_GROUP}"
: "${AZURE_CONTAINER_APP:?Set AZURE_CONTAINER_APP}"
: "${DIRECT_DATABASE_URL:?Set the direct Neon migration URL}"
: "${NEON_HOST:?Set the expected Neon direct hostname}"
node -e '
const target = new URL(process.env.DIRECT_DATABASE_URL);
if (target.protocol !== "postgresql:" || target.hostname !== process.env.NEON_HOST ||
    !target.hostname.endsWith(".neon.tech") || target.hostname.includes("-pooler.") ||
    !["require","verify-full"].includes(target.searchParams.get("sslmode"))) {
  throw Error("Expected the designated direct Neon endpoint with TLS.");
}'
test -z "$(git status --porcelain)" || { echo 'Commit changes before release.'; exit 1; }
app=(--name "$AZURE_CONTAINER_APP" --resource-group "$AZURE_RESOURCE_GROUP")
host=$(az containerapp show "${app[@]}" --query properties.configuration.ingress.fqdn -o tsv)
test -n "$host"
image="ghcr.io/oumersalah2-cmd/gebere360-api:$(git rev-parse HEAD)"
docker manifest inspect "$image" >/dev/null
(
  cd apps/api
  export DATABASE_URL="$DIRECT_DATABASE_URL"
  ../../node_modules/.bin/prisma migrate deploy
  ../../node_modules/.bin/prisma migrate status
)
az containerapp update "${app[@]}" --image "$image" --output none
curl --retry 12 --retry-all-errors --retry-delay 5 -fsS "https://$host/api/v1/health"
curl -fsS "https://$host/api/v1/auth/status"
