import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth } from '../../middleware/auth';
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
import { resetMailConfiguration, deliverResetMail } from '../../lib/reset-mail';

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
      passwordResetConfigured: !!ready() && !!resetMailConfiguration(),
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
      if (!(await matches(input.password, hash)))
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
      const settings = resetMailConfiguration();
      if (!settings) throw new AppError('Password reset email is not configured. Contact support.', 503, 'MAIL_UNAVAILABLE');
      const email = req.body.email.trim().toLowerCase();
      const token = secret(), resetHash = digest(token);
      const updated = await prisma.credential.updateMany({
        where: { user: { email } },
        data: { resetHash, resetExpires: new Date(Date.now() + 900000) },
      });
      // Do not disclose account existence or claim that a gateway accepted delivery.
      // Invalidate only this request's token if dispatch fails; never log the recipient or token.
      if (updated.count) void deliverResetMail(settings,email,token).catch(async()=>{
        console.warn('Password reset delivery failed; check transactional mail gateway.');
        try { await prisma.credential.updateMany({where:{resetHash},data:{resetHash:null,resetExpires:null}}); }
        catch { console.warn('Could not invalidate failed reset request. Token will expire.'); }
      });
      res.json({
        success: true,
        message: 'If the account exists and mail delivery succeeds, a reset link will arrive. Check spam and retry later if needed.',
      });
    } catch (error) {
      next(error);
    }
  },
);

authRouter.post('/reset-password', async (req, res, next) => {
  try {
    const { token, password } = z
      .object({ token: z.string().length(64), password: AuthRegisterSchema.shape.password })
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
