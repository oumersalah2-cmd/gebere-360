import { BadRequestError } from '../middleware/errorHandler';
import { z } from 'zod';
import { planFields, stockSchema } from '@gebere/shared';
import { Router } from 'express';
import { isUsingPrisma, prisma } from '../lib/db';
const names = ['soil', 'checkout', 'sms', 'inventory'] as const;
type Service = (typeof names)[number];
export function services() {
  return process.env.NODE_ENV === 'production' &&
    isUsingPrisma &&
    process.env.PLANNING_GATEWAY_TOKEN &&
    process.env.PLANNING_GATEWAY_URL?.startsWith('https://')
    ? names.filter(
        (name) =>
          process.env.PLANNING_SERVICES?.split(',').includes(name) &&
          (name !== 'checkout' || !!process.env.PLANNING_CHECKOUT_ORIGIN),
      )
    : [];
}
export async function gateway(name: Service, payload: unknown) {
  if (!services().includes(name)) throw new BadRequestError('Service is not configured');
  try {
    const response = await fetch(process.env.PLANNING_GATEWAY_URL + '/' + name, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + process.env.PLANNING_GATEWAY_TOKEN,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    });
    if (response.ok) return await response.json();
  } catch {}
  throw new BadRequestError('Partner service unavailable. Check the provider before retrying.');
}
const requestSchema = z.discriminatedUnion('service', [
  z.object({
    service: z.literal('soil'),
    plotId: z.string().max(90),
    sample: z.string().trim().max(90),
  }),
  z.object({ service: z.literal('checkout'), id: z.string().max(500) }),
  z.object({ service: z.literal('inventory'), stock: stockSchema }),
]);
export const partners = Router();
partners.post('/partner', async (req, res, next) => {
  try {
    const request = requestSchema.parse(req.body);
    if (!services().includes(request.service))
      throw new BadRequestError('Service is not configured');
    const userId = req.user!.id;
    let data;
    if (request.service === 'inventory') {
      if (req.user!.role !== 'admin') throw new BadRequestError('Administrator required');
      const { region, zone, woreda, year, season, crop, kind, product } = request.stock;
      data = stockSchema
        .pick({
          stock: true,
          priorIntent: true,
          priorSales: true,
          center: true,
        })
        .parse(
          await gateway('inventory', {
            region,
            zone,
            woreda,
            year,
            season,
            crop,
            kind,
            product,
          }),
        );
    } else if (request.service === 'soil') {
      const plot = await prisma.landRecord.findFirst({
        where: { id: request.plotId, userId },
      });
      if (!plot) throw new BadRequestError('Unknown plot');
      const coordinates = JSON.parse(plot.coordinatesJson || '[]');
      if (!request.sample && !coordinates?.length)
        throw new BadRequestError('Enter a sample ID or select a mapped plot');
      const result = await gateway('soil', {
        userId,
        plotId: plot.id,
        coordinates,
        sample: request.sample,
      });
      data = planFields.shape.soil.unwrap().parse(result);
    } else {
      const order = (
        await prisma.inputPlan.findFirst({
          where: { id: request.id, plot: { userId } },
        })
      )?.data;
      if (order?.status !== 'approved') throw new BadRequestError('Approval required');
      const result = await gateway('checkout', {
        userId,
        id: order.id,
        idempotencyKey: order.revision,
        lines: order.lines,
        woreda: order.woreda,
        season: order.season,
        year: order.year,
        crop: order.crop,
      });
      const url = new URL(result.url);
      if (url.protocol !== 'https:' || url.origin !== process.env.PLANNING_CHECKOUT_ORIGIN)
        throw new BadRequestError('Invalid checkout provider');
      data = { url: url.href };
    }
    res.set('Cache-Control', 'no-store').json({ success: true, data });
  } catch (error) {
    next(error instanceof z.ZodError ? new BadRequestError('Invalid partner data') : error);
  }
});
