#!/usr/bin/env bash
# Bind the key already saved in Azure. Never accept the key as an argument.
set -euo pipefail

fail() { printf '%s\n' "$1" >&2; exit 1; }
case "${1:-}" in
  --check|--apply) mode="$1" ;;
  *) fail 'Use --check or --apply with RESET_MAIL_FROM set to the verified address.' ;;
esac
[[ $# == 1 ]] || fail 'Unexpected arguments. Keep the API key in Azure Secrets.'
[[ ${RESET_MAIL_FROM:-} =~ ^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$ ]] ||
  fail 'Set RESET_MAIL_FROM to the plain email address verified in Brevo.'

app=(--resource-group rg-gebere360-prod --name gebere360-api --only-show-errors)
site=https://gebere360.pro.et
secret=$(az containerapp secret list "${app[@]}" --query "[?name=='brevo-api-key'].name | [0]" -o tsv)
[[ $secret == brevo-api-key ]] || fail 'First save brevo-api-key under Secrets in gebere360-api.'

# Select only mail routing fields. Do not read or print credential values.
settings=$(az containerapp show "${app[@]}" --query "properties.template.containers[].{
  name:name, origin:env[?name=='FRONTEND_URL'].value|[0],
  sender:env[?name=='RESET_MAIL_FROM'].value|[0], keyRef:env[?name=='BREVO_API_KEY'].secretRef|[0],
  conflicts:env[?name=='RESET_MAIL_URL' || name=='RESEND_API_KEY'].name
}" -o json)
jq -e --arg site "$site" 'length == 1 and .[0].name == "api" and
  (.[0].origin == $site or .[0].origin == ($site + "/")) and
  .[0].conflicts == []' <<<"$settings" >/dev/null ||
  fail 'Check the API container, FRONTEND_URL and any existing mail provider before continuing.'

if jq -e --arg sender "$RESET_MAIL_FROM" '.[0].keyRef == "brevo-api-key" and
  .[0].sender == $sender' <<<"$settings" >/dev/null; then
  echo 'The Brevo secret reference and sender are already set.'
elif [[ $mode == --check ]]; then
  echo 'Azure prerequisites passed. No changes made. Use --apply after verifying the sender in Brevo.'
  exit 0
else
  az containerapp update "${app[@]}" --container-name api --set-env-vars \
    'BREVO_API_KEY=secretref:brevo-api-key' "RESET_MAIL_FROM=$RESET_MAIL_FROM" --output none
fi

for attempt in {1..12}; do
  if curl -fsS --max-time 20 "$site/api/v1/auth/status" |
     jq -e '.success == true and .data.isProduction == true and .data.authConfigured == true and
       .data.recoveryConfigured == true and .data.googleRecoveryConfigured == true' >/dev/null; then
    echo 'Email and Google recovery are configured. Verify delivery with a controlled inbox.'
    exit 0
  fi
  sleep 5
done
fail 'The live site did not confirm both recovery options. Inspect the active Azure revision.'
