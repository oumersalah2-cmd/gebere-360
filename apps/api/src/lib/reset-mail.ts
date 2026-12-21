import { config } from '../config';

function trustedHttps(value: string | undefined) {
  try {
    const url = new URL(value || '');
    return url.protocol === 'https:' && !url.username && !url.password && !url.hash ? url : null;
  } catch { return null; }
}

export function resetMailConfiguration() {
  const gateway = trustedHttps(process.env.RESET_MAIL_URL);
  const frontend = trustedHttps(config.frontendUrl);
  const token = process.env.RESET_MAIL_TOKEN?.trim();
  if (!gateway || !frontend || !token) return null;
  return { gateway: gateway.href, frontend: frontend.origin, token };
}

export async function deliverResetMail(setting: NonNullable<ReturnType<typeof resetMailConfiguration>>, email: string, resetToken: string) {
  const response = await fetch(setting.gateway, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000),
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + setting.token },
    body: JSON.stringify({email, resetUrl: setting.frontend + '/auth/reset#' + resetToken}),
  });
  if (!response.ok) throw new Error('Reset gateway rejected delivery');
}
