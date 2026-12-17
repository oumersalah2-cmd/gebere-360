import { z } from 'zod';
const label = z
  .string()
  .trim()
  .min(1)
  .max(90)
  .transform((value) => value.replace(/\s+/g, ' '));
const amount = z.number().finite().min(0).max(100000000);
const district = z.object({
  region: label,
  zone: label,
  woreda: label,
  year: z.number().int().min(2000).max(2100),
  season: z.enum(['Meher', 'Belg', 'Irrigated']),
  crop: label,
});
const line = z.object({
  kind: z.enum(['Seed', 'Fertilizer', 'Other']),
  product: label,
  kg: amount.positive(),
});
export const planSchema = district.extend({
  plotId: label,
  kebele: label,
  previous: label,
  lines: z.array(line).max(10),
  confirmed: z.boolean(),
  soil: z
    .object({
      type: label,
      source: label,
      date: z
        .string()
        .date()
        .refine((value) => Date.parse(value) <= Date.now()),
      ph: z.number().min(0).max(14),
      organic: z.number().min(0).max(100),
      nitrogen: label,
      phosphorus: label,
      potassium: label,
    })
    .optional(),
}).refine(plan => plan.lines.length > 0 || (plan.soil && !plan.confirmed),
  'Add inputs or submit a soil test without a pre-order.');
export const stockSchema = district
  .merge(line.omit({ kg: true }))
  .extend({ stock: amount, priorIntent: amount, priorSales: amount,
    center: z.tuple([z.number().min(-90).max(90), z.number().min(-180).max(180)]).optional(),
  });
export const reviewSchema = z.object({
  id: z.string().max(500),
  revision: label,
  expert: label,
  reference: label,
  health: z.string().trim().min(1).max(500),
  suitable: label,
  timing: label,
  items: z
    .array(
      line
        .omit({ kg: true })
        .extend({ rate: amount.positive(), price: amount }),
    )
    .min(1)
    .max(10),
});
export type Plan = z.infer<typeof planSchema> & {
  id: string;
  revision: string;
  area: number;
  review?: z.infer<typeof reviewSchema>;
};
export type Stock = z.infer<typeof stockSchema>;
export type Demand = Stock & {
  intent: number;
  orders: number;
  forecast: number;
  plots: number;
};
export type PlanningView = {
  plans: Plan[];
  demand?: Demand[];
  queue?: Plan[];
  demo: boolean;
};
export function districtKey(row: Stock) {
  return JSON.stringify([
    row.region,
    row.zone,
    row.woreda,
    row.year,
    row.season,
    row.crop,
    row.kind,
    row.product,
  ]).toLowerCase();
}
export function summarize(plans: Plan[], stocks: Stock[]) {
  const groups = new Map<string, Demand>();
  for (const stock of stocks)
    groups.set(districtKey(stock), {
      ...stock,
      intent: 0,
      orders: 0,
      forecast: 0,
      plots: 0,
    });
  for (const {
    region,
    zone,
    woreda,
    year,
    season,
    crop,
    confirmed,
    lines,
  } of plans) {
    const seen = new Set<string>();
    for (const { kind, product, kg } of lines) {
      const stock = {
        region,
        zone,
        woreda,
        year,
        season,
        crop,
        kind,
        product,
        stock: 0,
        priorIntent: 0,
        priorSales: 0,
      };
      const key = districtKey(stock);
      const row = groups.get(key) ?? {
        ...stock,
        intent: 0,
        orders: 0,
        forecast: 0,
        plots: 0,
      };
      if (!seen.has(key)) row.plots++;
      seen.add(key);
      if (confirmed) row.orders += kg;
      else row.intent += kg;
      groups.set(key, row);
    }
  }
  return [...groups.values()].map((row) => ({
    ...row,
    forecast:
      row.orders +
      row.intent *
        (row.priorIntent ? Math.min(1, row.priorSales / row.priorIntent) : 1),
  }));
}
