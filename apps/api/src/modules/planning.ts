import { Router, Request, Response, NextFunction } from 'express';
import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import {
  Plan,
  Stock,
  planSchema,
  stockSchema,
  reviewSchema,
  districtKey,
  summarize,
} from '@gebere/shared';
import { inMemoryStore, isUsingPrisma, prisma } from '../lib/db';
import { requireAuth } from '../middleware/auth';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../middleware/errorHandler';
import { config } from '../config';
import { z } from 'zod';

const plans = new Map<string, Plan>();
const stocks = new Map<string, Stock>();
export const planningRouter = Router();
planningRouter.use(requireAuth);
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
  z.object({ action: z.literal('stock'), stock: stockSchema }),
  z.object({ action: z.literal('review'), review: reviewSchema }),
]);
function context({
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
}: Plan) {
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
      !isUsingPrisma &&
      config.nodeEnv === 'development' &&
      user.id === 'usr-demo-farmer-1';
    const admin = user.role === 'admin' || demo;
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
      if (input.action === 'stock') {
        if (!admin) throw new ForbiddenError('Administrator required');
        const data = input.stock,
          id = districtKey(data);
        if (isUsingPrisma)
          await prisma.districtStock.upsert({
            where: { id },
            create: { id, data },
            update: { data },
          });
        else stocks.set(id, data);
      } else {
        const id =
          input.action === 'save'
            ? JSON.stringify([
                input.plan.plotId,
                input.plan.year,
                input.plan.season,
              ])
            : input.action === 'review'
              ? input.review.id
              : input.id;
        const current: Plan | undefined = isUsingPrisma
          ? (await prisma.inputPlan.findUnique({ where: { id } }))?.data
          : plans.get(id);
        const revision =
          input.action === 'review' ? input.review.revision : input.revision;
        if (input.action === 'review' && !admin)
          throw new ForbiddenError('Administrator required');
        const plot =
          input.action === 'review'
            ? null
            : await owned(
                input.action === 'save'
                  ? input.plan.plotId
                  : (current?.plotId ?? ''),
              );
        const conflict = new BadRequestError(
          'Plan changed. Refresh before editing.',
        );
        if (current?.revision !== revision) throw conflict;
        const where = { id, data: { path: ['revision'], equals: revision } };
        if (input.action === 'cancel') {
          if (isUsingPrisma) {
            if (!(await prisma.inputPlan.deleteMany({ where })).count)
              throw conflict;
          } else plans.delete(id);
        } else {
          let data: Plan;
          if (input.action === 'review') {
            if (!current?.soil) throw new BadRequestError('Soil test required');
            data = { ...current, review: input.review, revision: randomUUID() };
          } else {
            data = {
              ...input.plan,
              area: plot.areaHectares,
              id,
              revision: randomUUID(),
            };
            if (
              current?.review &&
              isDeepStrictEqual(context(current), context(data))
            )
              data.review = current.review;
          }
          if (isUsingPrisma) {
            if (!current)
              await prisma.inputPlan.create({
                data: { id, plotId: data.plotId, data },
              });
            else if (
              !(await prisma.inputPlan.updateMany({ where, data: { data } }))
                .count
            )
              throw conflict;
          } else plans.set(id, data);
        }
      }
    }
    const records: Plan[] = isUsingPrisma
      ? (
          await prisma.inputPlan.findMany({
            where: admin ? {} : { plot: { userId: user.id } },
            select: { data: true },
          })
        ).map((row: { data: Plan }) => row.data)
      : [...plans.values()].filter(
          (plan) =>
            admin ||
            inMemoryStore.landRecords.get(plan.plotId)?.userId === user.id,
        );
    const own = admin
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
        ? (await prisma.districtStock.findMany()).map(
            (row: { data: Stock }) => row.data,
          )
        : [...stocks.values()];
    res
      .set('Cache-Control', 'no-store')
      .json({
        success: true,
        data: {
          demo,
          plans: records.filter((plan) => !own || own.has(plan.plotId)),
          ...(admin
            ? {
                demand: summarize(records, inventory),
                queue: records.filter((plan) => plan.soil),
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
