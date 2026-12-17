import { Request, Response, NextFunction } from 'express';
import { verifyAccess } from '../lib/tokens';
import { config } from '../config';
import { isUsingPrisma, prisma } from '../lib/db';
import { UnauthorizedError, ForbiddenError } from './errorHandler';
import type { UserRole } from '@gebere/shared';

export interface AuthenticatedUser {
  verifiedAdvisor?: boolean;
  sessionId?: string;
  id: string;
  email: string;
  role: UserRole;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export function isDemoToken(token: string) {
  return token === 'demo-token' || token.startsWith('demo-user-');
}

async function authenticate(req: Request): Promise<AuthenticatedUser | undefined> {
  const token = req.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1] || '';
  const demo = req.get('x-demo-user-id');
  if (demo || isDemoToken(token)) {
    if (config.isProduction || isUsingPrisma)
      throw new UnauthorizedError('Demo authentication prohibited in production or database mode.');
    const id = demo || (token === 'demo-token' ? 'usr-demo-farmer-1' : token.slice(10));
    return {
      id,
      email: id + '@gebere360.et',
      role: (req.get('x-demo-role') as UserRole) || 'farmer',
    };
  }
  if (!token || !prisma || config.jwtSecret.length < 32) return;
  const claims = verifyAccess(token);
  if (!claims) return;
  const session = await prisma.authSession.findFirst({
    where: { id: claims.jti, userId: claims.sub, expiresAt: { gt: new Date() } },
    select: { account: { select: { user: { select: { id: true, email: true, role: true } } } } },
  });
  if (!session) return;
  const user = session.account.user;
  return { ...user, sessionId: claims.jti, verifiedAdvisor: user.role === 'agronomist' };
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    req.user = await authenticate(req);
    if (!req.user) throw new UnauthorizedError('A valid authentication token is required.');
    next();
  } catch (error) {
    next(error);
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    req.user = await authenticate(req);
    next();
  } catch (error) {
    next(error);
  }
}

export function requireBotApiKey(req: Request, res: Response, next: NextFunction): void {
  if (!config.telegramBotApiKey) {
    return next(new UnauthorizedError('Telegram Bot API authentication is not configured.'));
  }

  const apiKey = req.headers['x-bot-api-key'] || req.headers['authorization'];

  if (!apiKey) {
    return next(new UnauthorizedError('Missing Telegram Bot API authentication key.'));
  }

  const token =
    typeof apiKey === 'string' && apiKey.startsWith('Bearer ')
      ? apiKey.substring(7).trim()
      : apiKey;

  if (token !== config.telegramBotApiKey) {
    return next(new ForbiddenError('Invalid Telegram Bot API Key.'));
  }

  next();
}

/**
 * Role-Based Access Control (RBAC) middleware.
 * Ensures req.user has one of the authorized roles.
 */
export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new UnauthorizedError('Authentication is required.'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ForbiddenError(`Access denied. Required role: ${allowedRoles.join(' or ')}.`),
      );
    }
    next();
  };
}
