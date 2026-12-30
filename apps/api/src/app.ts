import express, { Express, Request, Response } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { config } from './config';
import { errorHandler, ForbiddenError, NotFoundError } from './middleware/errorHandler';

// Route modules
import { healthRouter } from './modules/health/health.router';
import { planningRouter } from './modules/planning';
import { profilesRouter } from './modules/profiles/profiles.router';
import { farmsRouter } from './modules/farms/farms.router';
import { landRouter } from './modules/land/land.router';
import { expensesRouter } from './modules/expenses/expenses.router';
import { harvestsRouter } from './modules/harvests/harvests.router';
import { financeRouter } from './modules/finance/finance.router';
import { marketplaceRouter } from './modules/marketplace/marketplace.router';
import { cropHealthRouter } from './modules/crop-health/crop-health.router';
import { cropsRouter } from './modules/crops/crops.router';
import { locationsRouter } from './modules/locations/locations.router';
import { authRouter } from './modules/auth/auth.router';
import { usersRouter } from './modules/users/users.router';
import { notificationsRouter } from './modules/notifications/notifications.router';
import { cropProtectionRouter } from './modules/crop-protection/crop-protection.router';
import { openApiRouter } from './modules/docs/openapi.router';

export function createApp(): Express {
  const app = express();

  // Security Headers
  app.use(helmet());
  if (process.env.CONTAINER_APP_NAME) app.set('trust proxy', 1);

  // CORS Configuration
  const allowedOrigins = [
    config.frontendUrl,
    "https://gebere360.pro.et",
    "https://gebere-360.vercel.app",
    ...config.corsOrigins,
    ...(config.isProduction
      ? []
      : ['http://localhost:3000', 'http://127.0.0.1:3000', 'http://localhost:3001', 'http://127.0.0.1:3001']),
  ].filter(Boolean);

  const isDevLocalOrLanOrigin = (origin: string): boolean => {
    if (config.isProduction) return false;
    try {
      const { hostname } = new URL(origin);
      return (
        hostname === 'localhost' ||
        hostname === '127.0.0.1' ||
        hostname.startsWith('10.') ||
        hostname.startsWith('192.168.') ||
        /^172\.(1[6-9]|2\d|3[0-1])\./.test(hostname)
      );
    } catch {
      return false;
    }
  };

  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow requests with no origin (like mobile apps, curl, or server-to-server)
        if (!origin || allowedOrigins.includes(origin) || isDevLocalOrLanOrigin(origin)) {
          callback(null, true);
        } else {
          callback(new ForbiddenError("This website is not allowed to use the Gebere API."));
        }
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Bot-Api-Key', 'X-Demo-User-Id', 'X-Gebere-Client'],
    })
  );

  // Structured HTTP Request Logging
  if (config.nodeEnv !== 'test') {
    app.use(morgan(config.isProduction ? 'combined' : 'dev'));
  }

  // Rate Limiting (General API protection)
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 500, // Limit each IP to 500 requests per 15 minutes
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests created from this IP, please try again after 15 minutes.',
      },
    },
  });
  app.use('/api/', limiter);

  // Body Parsing (Supports high-resolution crop photos & leaf scans)
  app.use(express.json({ limit: '25mb' }));
  app.use(express.urlencoded({ extended: true, limit: '25mb' }));

  // Root information route
  app.get('/', (req: Request, res: Response) => {
    res.json({
      name: 'Gebere 360 API',
      status: 'operational',
      documentation: `${config.apiPrefix}/docs`,
      health: `${config.apiPrefix}/health`,
      version: '1.0.0',
    });
  });

  // Mount API v1 router
  const v1Router = express.Router();
  v1Router.use('/planning', planningRouter);
  v1Router.use('/health', healthRouter);
  v1Router.use('/auth', authRouter);
  v1Router.use('/users', usersRouter);
  v1Router.use('/profiles', profilesRouter);
  v1Router.use('/farms', farmsRouter);
  v1Router.use('/land', landRouter);
  v1Router.use('/expenses', expensesRouter);
  v1Router.use('/harvests', harvestsRouter);
  v1Router.use('/finance', financeRouter);
  v1Router.use('/marketplace', marketplaceRouter);
  v1Router.use('/crop-health', cropHealthRouter);
  v1Router.use('/crops', cropsRouter);
  v1Router.use('/locations', locationsRouter);
  v1Router.use('/crop-protection', cropProtectionRouter);
  v1Router.use('/notifications', notificationsRouter);
  v1Router.use('/docs', openApiRouter);

  app.use(config.apiPrefix, v1Router);

  // Catch-all 404 handler
  app.use((req: Request, res: Response, next) => {
    next(new NotFoundError(`Endpoint ${req.method} ${req.originalUrl} does not exist.`));
  });

  // Centralized Error Handler
  app.use(errorHandler);

  return app;
}
