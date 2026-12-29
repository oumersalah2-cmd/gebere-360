// A custom gateway takes precedence. Never forward a Resend credential to it.
export function resetMailer(env: NodeJS.ProcessEnv, frontend: string) {
  const { RESET_MAIL_URL, RESET_MAIL_TOKEN, RESEND_API_KEY, RESET_MAIL_FROM } = env;
  if (!/^https:\/\/[^/?#\s]+\/?$/.test(frontend)) return;
  const custom = Boolean(RESET_MAIL_URL);
  if (custom ? !RESET_MAIL_URL?.startsWith('https://') || !RESET_MAIL_TOKEN
    : !RESEND_API_KEY || !RESET_MAIL_FROM) return;
  return async (email: string, token: string) => {
    const resetUrl = frontend.replace(/\/$/, '') + '/auth/reset#' + token;
    const response = await fetch(RESET_MAIL_URL || 'https://api.resend.com/emails', {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + (custom ? RESET_MAIL_TOKEN : RESEND_API_KEY),
      },
      body: JSON.stringify(custom ? { email, resetUrl } : {
        from: RESET_MAIL_FROM, to: [email], subject: 'Reset your Gebere 360 password',
        text: 'Open this single-use link within 15 minutes to choose a new password.\n\n' +
          resetUrl + '\n\nIf you did not request this, ignore this message. Never share the link.',
      }),
    });
    if (!response.ok) throw new Error('Mail delivery rejected');
  };
}
