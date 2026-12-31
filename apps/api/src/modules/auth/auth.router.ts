import { googleClientId, verifiedGoogleIdentity } from '../../lib/google-identity';
import { resetMailer } from '../../lib/reset-mail';
import { Router, Request, Response, NextFunction } from 'express';
import { optionalAuth, requireAuth } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { config } from '../../config';
import { prisma, isUsingPrisma, inMemoryStore } from '../../lib/db';
import {
  AppError,
  BadRequestError,
  ForbiddenError,
  UnauthorizedError,
} from '../../middleware/errorHandler';
import {
  AuthRegisterSchema,
  AuthLoginSchema,
  AuthRefreshSchema,
  AuthForgotPasswordSchema,
} from '@gebere/shared';

import { randomUUID } from 'node:crypto';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { accessToken, digest, matches, passwordHash, secret } from '../../lib/tokens';

export const authRouter = Router();

authRouter.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

const ready = () => !!prisma && config.jwtSecret.length >= 32;
const lifetime = 30 * 86400000;
const cookie = {
  httpOnly: true,
  secure: config.isProduction,
  sameSite: 'strict' as const,
  path: config.apiPrefix + '/auth',
};
const limited = rateLimit({
  windowMs: 600000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
});

authRouter.get('/status', (_req, res) => {
  res.json({
    success: true,
    data: {
      authConfigured: ready(),
      // Keep the original flag specific to email for existing clients.
      recoveryConfigured: ready() && Boolean(resetMailer(process.env, config.frontendUrl)),
      googleRecoveryConfigured: ready() && Boolean(googleClientId()),
      isProduction: config.isProduction,
      demoTokensAllowed: !config.isProduction && !isUsingPrisma,
    },
  });
});

function sendSession(
  req: Request,
  res: Response,
  userId: string,
  id: string,
  refreshToken: string,
) {
  const browser = req.get('x-gebere-client') === 'web';
  if (browser) res.cookie('gebere_refresh', refreshToken, { ...cookie, maxAge: lifetime });
  res.json({
    success: true,
    data: {
      accessToken: accessToken(userId, id),
      expiresIn: 900,
      ...(!browser && { refreshToken }),
    },
  });
}

authRouter.use(['/login', '/register', '/forgot-password', '/reset-password'], limited);
authRouter.use(
  ['/login', '/register', '/forgot-password', '/reset-password', '/refresh'],
  (_req, _res, next) => {
    next(
      ready()
        ? undefined
        : new AppError('Database authentication is not configured.', 503, 'AUTH_UNAVAILABLE'),
    );
  },
);

authRouter.post(['/register', '/login'], async (req, res, next) => {
  try {
    const id = randomUUID(),
      refreshToken = secret();
    const session = {
      id,
      refreshHash: digest(refreshToken),
      expiresAt: new Date(Date.now() + lifetime),
    };
    let userId: string;
    if (req.path === '/register') {
      const input = AuthRegisterSchema.parse(req.body);
      userId = randomUUID();
      await prisma.userProfile.create({
        data: {
          id: userId,
          email: input.email.trim().toLowerCase(),
          fullName: input.fullName,
          phoneNumber: input.phone,
          region: input.region,
          zone: input.zone,
          woreda: input.woreda,
          role: input.role === 'buyer' ? 'buyer' : 'farmer',
          credential: {
            create: {
              passwordHash: await passwordHash(input.password),
              sessions: { create: session },
            },
          },
        },
      });
    } else {
      const input = AuthLoginSchema.parse(req.body);
      const account = await prisma.userProfile.findUnique({
        where: { email: input.email.trim().toLowerCase() },
        select: { id: true, credential: { select: { passwordHash: true } } },
      });
      const hash = account?.credential?.passwordHash;
      if (!(await matches(input.password, hash ?? undefined)))
        throw new UnauthorizedError('Incorrect email or password.');
      userId = account.id;
      await prisma.credential.update({
        where: { userId, passwordHash: hash },
        data: {
          sessions: { deleteMany: { expiresAt: { lte: new Date() } }, create: session },
        },
      });
    }
    sendSession(req, res, userId, id, refreshToken);
  } catch (error) {
    next(
      (error as { code?: string }).code === 'P2002'
        ? new BadRequestError('Account unavailable. Try signing in or resetting your password.')
        : error,
    );
  }
});

const googleCookie = { ...cookie, path: config.apiPrefix + '/auth/google' };
const challengeLifetime = 5 * 60_000;

function checkGoogleOrigin(req: Request) {
  const site = req.get('origin');
  if (!site || !['https://gebere360.pro.et', 'https://gebere-360.vercel.app', config.frontendUrl].includes(site))
    throw new ForbiddenError('Open Gebere to use Google sign-in.');
}

authRouter.get('/google/config', optionalAuth, async (req, res, next) => {
  try {
    const clientId = ready() ? googleClientId() ?? null : null;
    const linked = clientId && req.user && await prisma.credential.findUnique({
      where: { userId: req.user.id }, select: { googleSubject: true },
    });
    res.json({ success: true, data: { clientId, connected: Boolean(linked && linked.googleSubject) } });
  } catch (error) {
    next(error);
  }
});
// Viewing a Google button must not exhaust password login and recovery attempts.
authRouter.use('/google', rateLimit({
  windowMs: 600000, limit: 60, standardHeaders: true, legacyHeaders: false,
}));
authRouter.post('/google/challenge', optionalAuth, async (req, res, next) => {
  try {
    checkGoogleOrigin(req);
    if (!ready() || !googleClientId())
      throw new AppError('Google sign-in is not configured.', 503, 'GOOGLE_UNAVAILABLE');
    const mode = z.enum(['sign-in', 'connect', 'recover']).parse(req.body?.mode);
    const userId = mode === 'connect' ? req.user?.id : null;
    if (mode === 'connect' && !userId) throw new UnauthorizedError();
    const recovery = mode === 'recover';
    const proof = secret();
    const nonce = secret();
    await prisma.$transaction([
      prisma.googleSignInChallenge.deleteMany({ where: { expiresAt: { lte: new Date() } } }),
      prisma.googleSignInChallenge.create({
        data: { id: recovery ? 'recover:' + digest(proof) : digest(proof), nonce, userId, expiresAt: new Date(Date.now() + challengeLifetime) },
      }),
    ]);
    res.cookie(recovery ? 'gebere_google_reset' : 'gebere_google', proof, { ...googleCookie, maxAge: challengeLifetime });
    res.json({ success: true, data: { nonce } });
  } catch (error) {
    next(error);
  }
});

authRouter.post(['/google/verify', '/google/recover'], optionalAuth, async (req, res, next) => {
  try {
    checkGoogleOrigin(req);
    if (!ready() || !googleClientId())
      throw new AppError('Google sign-in is not configured.', 503, 'GOOGLE_UNAVAILABLE');
    const recovery = req.path === '/google/recover';
    const token = z.string().min(1).max(10000).parse(req.body?.credential);
    const cookieName = recovery ? 'gebere_google_reset' : 'gebere_google';
    const proof = req.get('cookie')?.split(/; */).find(c => c.startsWith(cookieName + '='))?.slice(cookieName.length + 1);
    if (!proof || !/^[a-f0-9]{64}$/.test(proof))
      throw new UnauthorizedError('Google sign-in expired. Please try again.');
    // A sign-in or link challenge can never be exchanged for a password reset.
    const idHash = (recovery ? 'recover:' : '') + digest(proof);
    const where = { id: idHash, expiresAt: { gt: new Date() } };
    const challenge = await prisma.googleSignInChallenge.findFirst({ where });
    if (!challenge || (challenge.userId && challenge.userId !== req.user?.id))
      throw new UnauthorizedError('Google sign-in expired. Please try again.');
    const identity = await verifiedGoogleIdentity(token, challenge.nonce);
    const used = await prisma.googleSignInChallenge.deleteMany({
      where: { id: idHash, expiresAt: { gt: new Date() } },
    });
    res.clearCookie(cookieName, googleCookie);
    if (!used.count) throw new UnauthorizedError('Google sign-in expired. Please try again.');

    if (recovery) {
      // A linked account must match its stable Google subject. For unlinked
      // farmer accounts, only Google itself can prove ownership of a Gmail
      // address. Never use an unlinked email to recover a staff account.
      const resetToken = secret();
      const reset = await prisma.credential.updateMany({
        where: {
          user: { email: identity.email }, passwordHash: { not: null },
          OR: [
            { googleSubject: identity.subject },
            ...(identity.email.endsWith('@gmail.com')
              ? [{ googleSubject: null, user: { role: 'farmer' } }] : []),
          ],
        },
        data: { resetHash: digest(resetToken), resetExpires: new Date(Date.now() + 900000) },
      });
      if (reset.count !== 1)
        throw new BadRequestError('This Google account cannot reset that password. Try another recovery method or sign in with Google.');
      // No session or account link is created. The page keeps this short-lived
      // proof only in memory and submits it to the standard single-use endpoint.
      res.json({ success: true, data: { resetToken, email: identity.email } });
      return;
    }
    if (challenge.userId) {
      const linked = await prisma.credential.updateMany({
        where: { userId: challenge.userId, user: { email: identity.email },
          OR: [{ googleSubject: null }, { googleSubject: identity.subject }] },
        data: { googleSubject: identity.subject },
      });
      if (!linked.count) throw new ForbiddenError('Choose the Google account with your Gebere email.');
      res.json({ success: true, data: { connected: true } });
      return;
    }

    const id = randomUUID(), refreshToken = secret();
    const session = { id, refreshHash: digest(refreshToken), expiresAt: new Date(Date.now() + lifetime) };
    const linked = await prisma.credential.findUnique({
      where: { googleSubject: identity.subject }, select: { userId: true },
    });
    let userId: string;
    if (linked) {
      userId = linked.userId;
      await prisma.credential.update({ where: { userId }, data: {
        sessions: { deleteMany: { expiresAt: { lte: new Date() } }, create: session },
      } });
    } else {
      const existing = await prisma.userProfile.findUnique({
        where: { email: identity.email }, select: { id: true },
      });
      if (existing) throw new BadRequestError('Sign in with your Gebere password, then connect Google in your profile.');
      userId = randomUUID();
      await prisma.userProfile.create({
        data: { id: userId, email: identity.email, fullName: identity.name, role: 'farmer',
          credential: { create: { googleSubject: identity.subject, sessions: { create: session } } } },
      });
    }
    sendSession(req, res, userId, id, refreshToken);
  } catch (error) {
    next((error as { code?: string }).code === 'P2002'
      ? new BadRequestError('This Google account is already in use. Sign in with your existing method.')
      : error);
  }
});

authRouter.post('/refresh', async (req, res, next) => {
  try {
    const token =
      req.get('x-gebere-client') === 'web'
        ? req.get('cookie')?.match(/(?:^|; *)gebere_refresh=([a-f0-9]{64})(?:;|$)/)?.[1]
        : AuthRefreshSchema.parse(req.body).refreshToken;
    if (!token) throw new UnauthorizedError();
    const refreshToken = secret();
    const where = { refreshHash: digest(token), expiresAt: { gt: new Date() } };
    const existing = await prisma.authSession.findFirst({ where });
    if (
      !existing ||
      !(await prisma.authSession.updateMany({ where, data: { refreshHash: digest(refreshToken) } }))
        .count
    )
      throw new UnauthorizedError('Invalid or expired refresh token.');
    sendSession(req, res, existing.userId, existing.id, refreshToken);
  } catch (error) {
    next(error);
  }
});

authRouter.post('/logout', requireAuth, async (req, res, next) => {
  try {
    if (req.user?.sessionId)
      await prisma.authSession.deleteMany({ where: { id: req.user.sessionId } });
    res.clearCookie('gebere_refresh', cookie);
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

authRouter.post(
  '/forgot-password',
  validateBody(AuthForgotPasswordSchema),
  async (req, res, next) => {
    try {
      const deliver = resetMailer(process.env, config.frontendUrl);
      if (!deliver)
        throw new AppError('Password reset email is not configured.', 503, 'MAIL_UNAVAILABLE');
      const email = req.body.email.trim().toLowerCase();
      const token = secret();
      const updated = await prisma.credential.updateMany({
        where: { user: { email }, passwordHash: { not: null } },
        data: {
          resetHash: digest(token),
          resetExpires: new Date(Date.now() + 900000),
        },
      });
      if (updated.count) {
        // Keep the same public response for existing and missing addresses.
        void deliver(email, token).catch(async () => {
          console.warn('Reset email unavailable');
          await prisma.credential.updateMany({
            where: { resetHash: digest(token) },
            data: { resetHash: null, resetExpires: null },
          }).catch(() => console.warn('Failed to clear undelivered reset code'));
        });
      }
      res.json({
        success: true,
        message: 'If the account exists, check your email for a reset link.',
      });
    } catch (error) {
      next(error);
    }
  },
);

authRouter.post('/reset-password', async (req, res, next) => {
  try {
    const { token, password } = z
      .object({ token: z.string().regex(/^[0-9a-f]{64}$/), password: AuthRegisterSchema.shape.password })
      .parse(req.body);
    await prisma.credential.update({
      where: { resetHash: digest(token), resetExpires: { gt: new Date() } },
      data: {
        passwordHash: await passwordHash(password),
        resetHash: null,
        resetExpires: null,
        sessions: { deleteMany: {} },
      },
    });
    res.clearCookie('gebere_refresh', cookie);
    res.json({ success: true });
  } catch (error) {
    next(
      (error as { code?: string }).code === 'P2025'
        ? new BadRequestError('Link expired or already used.')
        : error,
    );
  }
});

authRouter.get('/me', requireAuth, (req: Request, res: Response) => {
  res.json({ success: true, data: req.user });
});

// POST /api/v1/auth/claim-demo-data - Safely associates demo farm/plot records with a real account
authRouter.post(
  '/claim-demo-data',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const realUserId = req.user!.id;
      const { demoUserId } = req.body;

      if (!demoUserId || typeof demoUserId !== 'string') {
        throw new BadRequestError('demoUserId string is required to transfer records.');
      }

      if (config.isProduction || isUsingPrisma) {
        throw new ForbiddenError('Demo data transfer is strictly prohibited in production mode.');
      }

      // Strict security enforcement: Only allow claiming from authorized demo identifiers
      const isAuthorizedDemoUser =
        demoUserId.startsWith('demo-') ||
        demoUserId.startsWith('usr-demo-') ||
        demoUserId === 'usr-demo-farmer-1';

      if (!isAuthorizedDemoUser) {
        throw new ForbiddenError(
          'Security violation: Only verified demo accounts can be claimed into real accounts.',
        );
      }

      if (demoUserId === realUserId) {
        res.json({
          success: true,
          message: 'Source and target account IDs are identical; no transfer needed.',
          transferredCount: 0,
        });
        return;
      }

      let transferredFarms = 0;
      let transferredPlots = 0;
      let transferredExpenses = 0;
      let transferredHarvests = 0;

      for (const farm of inMemoryStore.farms.values()) {
        if (farm.userId === demoUserId) {
          farm.userId = realUserId;
          transferredFarms++;
        }
      }
      for (const plot of inMemoryStore.landRecords.values()) {
        if (plot.userId === demoUserId) {
          plot.userId = realUserId;
          transferredPlots++;
        }
      }
      for (const expense of inMemoryStore.expenses.values()) {
        if (expense.userId === demoUserId) {
          expense.userId = realUserId;
          transferredExpenses++;
        }
      }
      for (const harvest of inMemoryStore.harvests.values()) {
        if (harvest.userId === demoUserId) {
          harvest.userId = realUserId;
          transferredHarvests++;
        }
      }

      res.json({
        success: true,
        message: `Successfully transferred records from ${demoUserId} to ${realUserId}`,
        transferred: {
          farms: transferredFarms,
          plots: transferredPlots,
          expenses: transferredExpenses,
          harvests: transferredHarvests,
          total: transferredFarms + transferredPlots + transferredExpenses + transferredHarvests,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);
