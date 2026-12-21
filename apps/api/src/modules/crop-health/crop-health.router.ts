import { Router, Request, Response, NextFunction } from 'express';
import { requireBotApiKey, optionalAuth, requireAuth, requireRole } from '../../middleware/auth';
import { cropHealthService } from './crop-health.service';
import { GebereVisionAIEngine } from './gebere-vision.engine';
import { inMemoryStore, isUsingPrisma, prisma, ensureUserProfile } from '../../lib/db';
import { z } from 'zod';
import { validateBody } from '../../middleware/validate';
import { AppError, BadRequestError } from '../../middleware/errorHandler';
import { adminReview, decideReview, ownReviews, pendingReviews, queueDiagnosisReview, reviewByReceipt } from './diagnosis-review';
import { DiagnosisRequestInput, AgriculturalQuestionInput } from '@gebere/shared';

export const cropHealthRouter = Router();

const MAX_IMAGE_DATA_URI_BYTES = 10 * 1024 * 1024; // 10 MB limit
const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

const AI_DISCLAIMER =
  'Advisory Notice: AI-generated crop diagnoses and recommendations are preliminary observations and do not replace verification by a qualified agricultural expert or Kebele Development Agent (DA).';

function validateCropImage(imageUrl?: string): void {
  if (!imageUrl) return;
  if (imageUrl.startsWith('data:')) {
    const match = imageUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (!match) {
      throw new BadRequestError('Invalid image data URI format.');
    }
    const mimeType = match[1].toLowerCase();
    if (!ALLOWED_IMAGE_MIME_TYPES.includes(mimeType)) {
      throw new BadRequestError('Unsupported image format. Allowed formats: JPEG, PNG, WebP.');
    }
    const encoded = match[2];
    const approxBytes = Math.ceil((encoded.length * 3) / 4);
    if (approxBytes > MAX_IMAGE_DATA_URI_BYTES) {
      throw new BadRequestError('Image file size exceeds the 10 MB maximum limit.');
    }
    if (encoded.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
      throw new BadRequestError('Invalid base64 image data.');
    }
  } else {
    throw new BadRequestError('Upload a JPEG, PNG or WebP image directly.');
  }
}

const DiagnosisRequestSchema = z.object({
  language: z.enum(['en', 'om', 'am']).optional(),
  crop: z.string().trim().min(1, 'Crop name is required').max(80),
  region: z.string().max(120).optional(),
  zone: z.string().max(120).optional(),
  imageUrl: z.string().optional(),
  observedSymptoms: z.string().max(1500).optional(),
  reviewIfUncertain: z.boolean().optional(),
});

const AgriculturalQuestionSchema = z.object({
  question: z.string().min(5, 'Question must be at least 5 characters').max(1500),
  crop: z.string().max(80).optional(),
  region: z.string().max(80).optional(),
  language: z.enum(['en', 'om', 'am']).optional().default('en'),
});

const RequestExpertSchema = z.object({
  diagnosisId: z.string().optional().default('DIAG-MANUAL'),
  crop: z.string().min(1),
  location: z.string().optional(),
  region: z.string().optional(),
  zone: z.string().optional(),
  woreda: z.string().optional(),
  contactPhone: z.string().optional(),
  farmerContact: z.string().optional(),
  farmerName: z.string().optional(),
  disease: z.string().optional(),
  notes: z.string().optional(),
});

const BotDiagnosticSyncSchema = z.object({
  farmerTelegramId: z.string().optional(),
  crop: z.string().min(1),
  symptoms: z.string().optional(),
  diseaseIdentified: z.string().optional(),
  confidence: z.number().min(0).max(100).optional(),
  region: z.string().optional(),
  language: z.string().optional(),
});

// GET /api/v1/crop-health/status - Reports honest bot connection status
cropHealthRouter.get('/status', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const status = await cropHealthService.getStatus();
    res.json({ success: true, data: status });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/crop-health/diagnose - Gebere Vision AI Diagnostic Analysis Engine
cropHealthRouter.post(
  '/diagnose',
  // Guests may submit without credentials. An invalid supplied token must not
  // silently turn an account's diagnosis into an anonymous record.
  (req, res, next) => req.headers.authorization !== undefined
    ? requireAuth(req, res, next) : optionalAuth(req, res, next),
  validateBody(DiagnosisRequestSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input: DiagnosisRequestInput = req.body;
      validateCropImage(input.imageUrl);

      let rawResult;
      try {
        rawResult = await GebereVisionAIEngine.analyzeCrop(input);
      } catch (error) {
        if (input.imageUrl && input.reviewIfUncertain && error instanceof AppError &&
            ['VISION_REVIEW_REQUIRED','VISION_INCONCLUSIVE','VISION_UNAVAILABLE','VISION_QUOTA'].includes(error.code)) {
          const reason = error.code === 'VISION_REVIEW_REQUIRED' ? 'model_uncertain' :
            error.code === 'VISION_INCONCLUSIVE' ? 'inconclusive' : 'analysis_unavailable';
          const review = await queueDiagnosisReview(input, reason, req.user);
          res.set('Cache-Control','private, no-store').status(202).json({success:true,data:review});
          return;
        }
        throw error;
      }
      const result = {
        ...rawResult,
        disclaimer: AI_DISCLAIMER,
      };
      const userId = req.user?.id || null;

      // Save diagnostic log
      if (isUsingPrisma && prisma) {
        if (req.user) {
          await ensureUserProfile(req.user);
        }
        await prisma.cropDiagnosisLog.create({
          data: {
            id: result.id,
            userId,
            source: result.method === 'image' ? 'gebere_vision_ai_web' : 'symptom_reference',
            crop: result.crop,
            symptoms: result.observedSymptoms.join('; '),
            diseaseIdentified: result.diseaseName,
            scientificName: result.scientificName,
            severity: result.severity,
            confidence: result.confidenceScore,
            managementAdvice: result.approvedManagementAdvice,
            imageUrl: input.imageUrl && !input.imageUrl.startsWith('data:') ? input.imageUrl : null,
            disclaimer: AI_DISCLAIMER,
            region: input.region || null,
            status: result.status,
          },
        });
      } else {
        inMemoryStore.diagnosisLogs.unshift({
          ...result,
          userId,
          region: input.region,
          zone: input.zone,
          source: result.method === 'image' ? 'gebere_vision_ai_web' : 'symptom_reference',
        });
      }

      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

// Human review routes: the guest receipt is supplied in a POST body, never a URL.
const ReceiptSchema = z.object({ receipt: z.string().trim().regex(/^[a-f0-9-]{36}\.[A-Za-z0-9_-]{43}$/) });
const ReviewDecisionSchema = z.discriminatedUnion('action', [
  z.object({action:z.literal('approve'),confirmed:z.literal(true),assessmentStatus:z.enum(['healthy','disease_detected']),diseaseName:z.string().trim().min(1).max(120),note:z.string().trim().min(1).max(1000)}).strict(),
  z.object({action:z.literal('request_new_photo'),note:z.string().trim().min(1).max(1000)}).strict(),
]);
cropHealthRouter.use('/reviews', (_req,res,next) => { res.set('Cache-Control','private, no-store'); next(); });
cropHealthRouter.post('/reviews/receipt', validateBody(ReceiptSchema), async (req,res,next) => {
  try { res.json({success:true,data:await reviewByReceipt(req.body.receipt)}); } catch(error) { next(error); }
});
cropHealthRouter.get('/reviews/mine', requireAuth, async (req,res,next) => {
  try { res.json({success:true,data:await ownReviews(req.user!.id)}); } catch(error) { next(error); }
});
cropHealthRouter.get('/reviews/admin', requireAuth, requireRole('admin'), async (_req,res,next) => {
  try { res.json({success:true,data:await pendingReviews()}); } catch(error) { next(error); }
});
cropHealthRouter.get('/reviews/admin/:id', requireAuth, requireRole('admin'), async (req,res,next) => {
  try { res.json({success:true,data:await adminReview(String(req.params.id))}); } catch(error) { next(error); }
});
cropHealthRouter.patch('/reviews/admin/:id', requireAuth, requireRole('admin'), validateBody(ReviewDecisionSchema), async (req,res,next) => {
  try { res.json({success:true,data:await decideReview(String(req.params.id),req.body,req.user!.id)}); } catch(error) { next(error); }
});

// POST /api/v1/crop-health/ask - Agricultural advisory Q&A
cropHealthRouter.post(
  '/ask',
  optionalAuth,
  validateBody(AgriculturalQuestionSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input: AgriculturalQuestionInput = req.body;
      const answer = await GebereVisionAIEngine.answerAgriculturalQuestion(input);
      res.status(200).json({ success: true, data: answer });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/v1/crop-health/history - Retrieve diagnostic scan records (scoped to user when authenticated)
cropHealthRouter.get('/history', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const requestedLimit = Number(req.query.limit ?? 10);
    const limit = Number.isInteger(requestedLimit) ? Math.min(50, Math.max(1, requestedLimit)) : 10;

    if (isUsingPrisma && prisma) {
      const logs = await prisma.cropDiagnosisLog.findMany({
        where: { userId },
        take: limit,
        orderBy: { createdAt: 'desc' },
      });
      res.json({ success: true, count: logs.length, data: logs });
      return;
    }

    const filtered = inMemoryStore.diagnosisLogs.filter((l) => l.userId === userId);
    const logs = filtered.slice(0, limit);
    res.json({ success: true, count: logs.length, data: logs });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/crop-health/request-expert - Request extension agronomist field visit
cropHealthRouter.post(
  '/request-expert',
  optionalAuth,
  validateBody(RequestExpertSchema),
  (_req, res) => {
    res.status(503).json({
      success: false,
      error: { code: 'DISPATCH_UNAVAILABLE', message: 'Field visit booking is unavailable. Contact your local extension office directly.' },
    });
  }
);

// POST /api/v1/crop-health/bot-sync - Secure webhook endpoint for existing Telegram Bot
cropHealthRouter.post(
  '/bot-sync',
  requireBotApiKey,
  validateBody(BotDiagnosticSyncSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = req.body;

      if (isUsingPrisma && prisma) {
        const record = await prisma.cropDiagnosisLog.create({
          data: {
            source: 'telegram_bot',
            farmerTelegramId: data.farmerTelegramId || null,
            crop: data.crop,
            symptoms: data.symptoms || null,
            diseaseIdentified: data.diseaseIdentified || null,
            confidence: data.confidence || null,
            region: data.region || null,
            language: data.language || null,
            status: 'synced_from_bot',
          },
        });
        res.status(201).json({ success: true, message: 'Diagnosis synced successfully from Telegram Bot', data: record });
        return;
      }

      const log = {
        id: `diag-sync-${Date.now()}`,
        ...data,
        source: 'telegram_bot',
        createdAt: new Date().toISOString(),
      };
      inMemoryStore.diagnosisLogs.push(log);

      res.status(201).json({ success: true, message: 'Diagnosis synced successfully from Telegram Bot', data: log });
    } catch (err) {
      next(err);
    }
  }
);
