import { labsRouter, verifiedSoil } from './labs';
import { Router, Request, Response, NextFunction } from 'express';
import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { isDeepStrictEqual } from 'node:util';
import {
  Plan,
  Stock,
  planSchema,
  stockSchema,
  reviewSchema,
  districtKey,
  summarize,
  harvestSchema,
  receiptSchema,
  pilotReport,
} from '@gebere/shared';
import { inMemoryStore, isUsingPrisma, prisma } from '../lib/db';
import { requireAuth } from '../middleware/auth';
import { BadRequestError, ForbiddenError, NotFoundError } from '../middleware/errorHandler';
import { config } from '../config';
import { z } from 'zod';
import { gateway, partners, services } from './planning-services';

const plans = new Map<string, Plan>();
const stocks = new Map<string, Stock>();
export const planningRouter = Router();
planningRouter.use(requireAuth);
planningRouter.use('/labs',labsRouter);
planningRouter.use(partners);
const actionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('save'),
    plan: planSchema,
    revision: z.string().optional(),
  }),
  z.object({
    action: z.literal('cancel'),
    id: z.string(),
    revision: z.string(),
  }),
  z.object({
    action: z.literal('harvest'),
    id: z.string(),
    revision: z.string(),
    harvest: harvestSchema,
  }),
  z.object({ action: z.literal('stock'), stock: stockSchema, expected: z.number().optional() }),
  z.object({ action: z.literal('review'), review: reviewSchema }),
  z.object({
    action: z.literal('decide'),
    id: z.string(),
    revision: z.string(),
    receipt: receiptSchema.optional(),
    status: z.enum(['approved', 'rejected', 'fulfilled']),
  }),
]);
type Decision = Extract<z.infer<typeof actionSchema>, { action: 'decide' }>;
async function decide(input: Decision, recordedBy: string) {
  const run = async (database?: Prisma.TransactionClient) => {
    const plan = database
      ? ((await database.inputPlan.findUnique({ where: { id: input.id } }))?.data as
          | Plan
          | undefined)
      : plans.get(input.id);
    if (
      !plan?.confirmed ||
      plan.harvest ||
      (input.status === 'approved' && plan.soil && !plan.review) ||
      (input.status === 'fulfilled' &&
        (!input.receipt || (plan.soil && input.receipt.date < plan.soil.date))) ||
      plan.revision !== input.revision ||
      (input.status === 'fulfilled'
        ? plan.status !== 'approved'
        : plan.status && !(plan.status === 'approved' && input.status === 'rejected'))
    )
      throw new BadRequestError('Order changed or invalid transition. Refresh the order list.');
    const changes = new Map<string, Stock>();
    if (input.status === 'fulfilled' && input.receipt) {
      const receipt = input.receipt;
      const duplicates = database
        ? await database.inputPlan.findMany({
            where: { data: { path: ['receipt', 'reference'], string_contains: receipt.reference, mode: 'insensitive' } },
            select: { data: true },
          })
        : [...plans.values()].map(data => ({ data }));
      if (duplicates.some(({ data }) => {
        const recorded = (data as Plan).receipt;
        return recorded?.cooperative.toLowerCase() === receipt.cooperative.toLowerCase() &&
          recorded.reference.toLowerCase() === receipt.reference.toLowerCase();
      })) throw new BadRequestError('This cooperative receipt is already recorded.');
      for (const line of receipt.lines) {
        const id = districtKey({ ...plan, ...line, stock: 0, priorIntent: 0, priorSales: 0 });
        const row =
          changes.get(id) ??
          (database
            ? ((await database.districtStock.findUnique({ where: { id } }))?.data as
                | Stock
                | undefined)
            : stocks.get(id));
        if (!row || row.stock + 1e-9 < line.kg)
          throw new BadRequestError('Insufficient allocation for ' + line.product);
        changes.set(id, { ...row, stock: Math.max(0, row.stock - line.kg) });
      }
    }
    const owner = database
      ? await database.landRecord.findUnique({ where: { id: plan.plotId } })
      : inMemoryStore.landRecords.get(plan.plotId);
    if (!owner) throw new NotFoundError('Plot no longer exists');
    if (input.status !== 'rejected' && owner.areaHectares !== plan.area)
      throw new BadRequestError('Plot area changed. Reject and revise the order.');
    const data = {
      ...plan,
      ...(input.status === 'fulfilled' && input.receipt
        ? { receipt: { ...input.receipt, recordedBy } }
        : {}),
      status: input.status,
      revision: randomUUID(),
    };
    const notice = {
      id: randomUUID(),
      userId: owner.userId,
      title: 'Input request ' + input.status,
      message: plan.crop + ' · ' + plan.season + ' ' + plan.year,
      type: 'farm' as const,
      read: false,
      link: '/planning',
      createdAt: new Date().toISOString(),
    };
    if (database) {
      for (const [id, stock] of changes)
        await database.districtStock.update({ where: { id }, data: { data: stock } });
      await database.inputPlan.update({ where: { id: plan.id }, data: { data } });
      await database.notification.create({ data: notice });
      if (plan.sms)
        return { userId: owner.userId, message: notice.title, idempotencyKey: notice.id };
    } else {
      for (const [id, stock] of changes) stocks.set(id, stock);
      plans.set(plan.id, data);
      inMemoryStore.notifications.set(notice.id, notice);
    }
  };
  if (!isUsingPrisma) return run();
  const sms = await prisma.$transaction(run, { isolationLevel: 'Serializable' });
  if (sms && services().includes('sms')) {
    try {
      await gateway('sms', sms);
    } catch {
      console.warn('Order saved; SMS delivery unconfirmed');
    }
  }
}
function context({ region, zone, woreda, kebele, year, season, crop, previous, area, soil }: Plan) {
  return {
    region,
    zone,
    woreda,
    kebele,
    year,
    season,
    crop,
    previous,
    area,
    soil,
  };
}
async function handle(req: Request, res: Response, next: NextFunction) {
  try {
    const user = req.user!;
    const demo =
      !isUsingPrisma && config.nodeEnv === 'development' && user.id === 'usr-demo-farmer-1';
    const admin = user.role === 'admin' || demo;
    const advisor = admin || user.verifiedAdvisor === true;
    const owned = async (id: string) => {
      const plot = isUsingPrisma
        ? await prisma.landRecord.findUnique({ where: { id } })
        : inMemoryStore.landRecords.get(id);
      if (!plot || plot.userId !== user.id)
        throw new NotFoundError('Select one of your saved plots.');
      return plot;
    };
    if (req.method === 'POST') {
      const result = actionSchema.safeParse(req.body);
      if (!result.success)
        throw new BadRequestError(
          result.error.issues
            .map((issue) => issue.path.join('.') + ': ' + issue.message)
            .join('; '),
        );
      const input = result.data;
      if (input.action === 'decide') {
        if (!admin) throw new ForbiddenError('Administrator required');
        await decide(input, user.id);
      } else if (input.action === 'stock') {
        if (!admin) throw new ForbiddenError('Administrator required');
        const data = input.stock,
          id = districtKey(data);
        const conflict = new BadRequestError('Stock changed. Refresh before updating.');
        if (isUsingPrisma) {
          await prisma.$transaction(
            async (database: Prisma.TransactionClient) => {
              const existing = await database.districtStock.findUnique({ where: { id } });
              if (existing && (existing.data as Stock).stock !== input.expected) throw conflict;
              await database.districtStock.upsert({
                where: { id },
                create: { id, data },
                update: { data },
              });
            },
            { isolationLevel: 'Serializable' },
          );
        } else {
          if (stocks.has(id) && stocks.get(id)?.stock !== input.expected) throw conflict;
          stocks.set(id, data);
        }
      } else {
        const id =
          input.action === 'save'
            ? JSON.stringify([input.plan.plotId, input.plan.year, input.plan.season])
            : input.action === 'review'
              ? input.review.id
              : input.id;
        const current: Plan | undefined = isUsingPrisma
          ? (await prisma.inputPlan.findUnique({ where: { id } }))?.data
          : plans.get(id);
        const revision = input.action === 'review' ? input.review.revision : input.revision;
        if (input.action === 'review' && !advisor)
          throw new ForbiddenError('Verified agronomist required');
        const plot =
          input.action === 'review'
            ? null
            : await owned(input.action === 'save' ? input.plan.plotId : (current?.plotId ?? ''));
        const conflict = new BadRequestError('Plan changed. Refresh before editing.');
        if (current?.revision !== revision) throw conflict;
        if (current?.harvest && input.action !== 'harvest')
          throw new BadRequestError('Harvest recorded. This season is closed.');
        if (
          input.action !== 'harvest' &&
          (current?.status === 'fulfilled' || current?.status === 'approved')
        )
          throw new BadRequestError('Approved and fulfilled orders are locked.');
        const where = { id, data: { path: ['revision'], equals: revision } };
        if (input.action === 'cancel') {
          if (isUsingPrisma) {
            if (!(await prisma.inputPlan.deleteMany({ where })).count) throw conflict;
          } else plans.delete(id);
        } else {
          let data: Plan;
          if (input.action === 'harvest') {
            const h = input.harvest;
            if (
              !current ||
              current.area <= 0 ||
              current.area !== plot.areaHectares ||
              (current.confirmed &&
                current.status !== 'fulfilled' &&
                current.status !== 'rejected') ||
              (h.group === 'advised' && !current.review) ||
              (h.group === 'control' && current.review) ||
              (current.harvest && current.harvest.group !== h.group) ||
              Number(h.date.slice(0, 4)) < current.year ||
              h.date < (current.receipt?.date ?? current.soil?.date ?? '')
            )
              throw new BadRequestError('Check season, group, plot area and outstanding orders.');
            data = { ...current, harvest: h, revision: randomUUID() };
          } else if (input.action === 'review') {
            if (!current?.soil) throw new BadRequestError('Soil test required');
            data = {
              ...current,
              review: input.review,
              reviewedBy: user.id,
              revision: randomUUID(),
            };
          } else {
            data = {
              ...input.plan,
              area: plot.areaHectares,
              id,
              revision: randomUUID(),
            };
            if(data.soil?.sampleId?.startsWith("GS-")) data.soil=await verifiedSoil(data.soil.sampleId,data.plotId);
            if (current?.review && isDeepStrictEqual(context(current), context(data))) {
              data.review = current.review;
              if (current.reviewedBy) data.reviewedBy = current.reviewedBy;
            }
          }
          if (isUsingPrisma) {
            if (!current)
              await prisma.inputPlan.create({
                data: { id, plotId: data.plotId, data },
              });
            else if (!(await prisma.inputPlan.updateMany({ where, data: { data } })).count)
              throw conflict;
          } else plans.set(id, data);
        }
      }
    }
    const records: Plan[] = isUsingPrisma
      ? (
          await prisma.inputPlan.findMany({
            where: advisor ? {} : { plot: { userId: user.id } },
            select: { data: true },
          })
        ).map((row: { data: Plan }) => row.data)
      : [...plans.values()].filter(
          (plan) => advisor || inMemoryStore.landRecords.get(plan.plotId)?.userId === user.id,
        );
    const own = advisor
      ? new Set<string>(
          isUsingPrisma
            ? (
                await prisma.landRecord.findMany({
                  where: { userId: user.id },
                  select: { id: true },
                })
              ).map((plot: { id: string }) => plot.id)
            : [...inMemoryStore.landRecords.values()]
                .filter((plot) => plot.userId === user.id)
                .map((plot) => plot.id),
        )
      : null;
    const inventory: Stock[] = !admin
      ? []
      : isUsingPrisma
        ? (await prisma.districtStock.findMany()).map((row: { data: Stock }) => row.data)
        : [...stocks.values()];
    res.set('Cache-Control', 'no-store').json({
      success: true,
      data: {
        demo,
        supportsPilot: true,
        services: services(),
        plans: records.filter((plan) => !own || own.has(plan.plotId)),
        ...(advisor
          ? {
              queue: records
                .filter(
                  (plan) =>
                    plan.soil &&
                    !plan.harvest &&
                    plan.status !== 'approved' &&
                    plan.status !== 'fulfilled',
                )
                .map(({ receipt, ...plan }) => ({ ...plan, lines: [] })),
            }
          : {}),
        ...(admin
          ? {
              pilot: pilotReport(records),
              demand: summarize(records, inventory),
              requests: records
                .filter((plan) => plan.confirmed)
                .map(({ harvest, ...plan }) => plan),
            }
          : {}),
      },
    });
  } catch (error) {
    next(error);
  }
}
planningRouter.get('/', handle);
planningRouter.post('/', handle);
