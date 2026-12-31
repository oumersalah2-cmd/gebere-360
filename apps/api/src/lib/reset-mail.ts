import { z } from 'zod';

// Select one fixed provider or the explicitly configured gateway. A gateway
// never receives a provider key, even when its configuration is incomplete.
export function resetMailer(env: NodeJS.ProcessEnv, frontend: string) {
  const { RESET_MAIL_URL, RESET_MAIL_TOKEN, RESEND_API_KEY, BREVO_API_KEY, RESET_MAIL_FROM } = env;
  let origin: URL;
  try {
    origin = new URL(frontend);
  } catch { return; }
  if (origin.protocol !== 'https:' || origin.username || origin.password ||
      origin.href !== origin.origin + '/') return;

  const custom = Boolean(RESET_MAIL_URL);
  const brevo = !custom && Boolean(BREVO_API_KEY);
  if (custom) {
    if (!RESET_MAIL_TOKEN?.trim() || !z.string().url().safeParse(RESET_MAIL_URL).success ||
        !RESET_MAIL_URL?.startsWith('https://')) return;
  } else if (brevo) {
    if (!BREVO_API_KEY?.trim() || !z.string().email().safeParse(RESET_MAIL_FROM).success) return;
  } else if (!RESEND_API_KEY?.trim() || !RESET_MAIL_FROM?.trim()) return;

  return async (email: string, token: string) => {
    const resetUrl = origin.origin + '/auth/reset#' + token;
    const subject = 'Reset your Gebere 360 password';
    const text = 'Open this single-use link within 15 minutes to choose a new password.\n\n' +
      resetUrl + '\n\nIf you did not request this, ignore this message. Never share the link.';
    const url = RESET_MAIL_URL || (brevo ? 'https://api.brevo.com/v3/smtp/email' : 'https://api.resend.com/emails');
    const headers: Record<string,string> = { 'Content-Type': 'application/json' };
    if (brevo) headers['api-key'] = BREVO_API_KEY!;
    else headers.Authorization = 'Bearer ' + (custom ? RESET_MAIL_TOKEN : RESEND_API_KEY);
    const response = await fetch(url, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
      headers,
      body: JSON.stringify(custom ? { email, resetUrl } : brevo ? {
        sender: { name: 'Gebere 360', email: RESET_MAIL_FROM },
        to: [{ email }], subject, textContent: text,
      } : { from: RESET_MAIL_FROM, to: [email], subject, text }),
    });
    if (!response.ok) throw new Error('Mail delivery rejected');
  };
}
