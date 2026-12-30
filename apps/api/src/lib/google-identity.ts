import { OAuth2Client } from 'google-auth-library';
import { AppError, UnauthorizedError } from '../middleware/errorHandler';

const google = new OAuth2Client();

export function googleClientId() {
  const id = process.env.GOOGLE_CLIENT_ID?.trim();
  return id && /^[a-z0-9-]+\.apps\.googleusercontent\.com$/i.test(id) ? id : undefined;
}

export async function verifiedGoogleIdentity(token: string, nonce: string) {
  const audience = googleClientId();
  if (!audience) throw new AppError('Google sign-in is not configured.', 503, 'GOOGLE_UNAVAILABLE');

  const ticket = await google.verifyIdToken({ idToken: token, audience }).catch(() => {
    throw new UnauthorizedError('Google could not confirm this sign-in. Please try again.');
  });
  const identity = ticket.getPayload();
  if (!identity?.sub || identity.nonce !== nonce || !identity.email) {
    throw new UnauthorizedError('Google could not confirm this sign-in. Please try again.');
  }
  const email = identity.email.trim().toLowerCase();
  // Google maintains ownership for Gmail and accounts managed by Google Workspace.
  if (identity.email_verified !== true || (!email.endsWith('@gmail.com') && !identity.hd)) {
    throw new UnauthorizedError('Use a Gmail or managed Google Workspace account.');
  }
  return { subject: identity.sub, email, name: identity.name?.trim().slice(0, 120) || email.split('@')[0] };
}
