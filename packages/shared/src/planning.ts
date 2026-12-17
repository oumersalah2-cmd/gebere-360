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
export const planFields = district.extend({
  plotId: label,
  kebele: label,
  previous: label,
  lines: z.array(line).max(10),
  confirmed: z.boolean(),
  sms: z.boolean().optional(),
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
});
export const planSchema = planFields.refine(
  (plan) => plan.lines.length > 0 || (plan.soil && !plan.confirmed),
  'Add inputs or submit a soil test without a pre-order.',
);
export const stockSchema = district
  .merge(line.omit({ kg: true }))
  .extend({
    stock: amount,
    priorIntent: amount,
    priorSales: amount,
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
    .array(line.omit({ kg: true }).extend({ rate: amount.positive(), price: amount }))
    .min(1)
    .max(10),
});
export type Plan = z.infer<typeof planSchema> & {
  id: string;
  revision: string;
  area: number;
  status?: 'approved' | 'rejected' | 'fulfilled';
  review?: z.infer<typeof reviewSchema>;
};
export type Stock = z.infer<typeof stockSchema>;
export type Demand = Stock & {
  method?: 'regression' | 'ratio' | 'upper bound';
  intent: number;
  orders: number;
  forecast: number;
  plots: number;
};
export type PlanningView = {
  services?: string[];
  requests?: Plan[];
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
  for (const { status, region, zone, woreda, year, season, crop, confirmed, lines } of plans) {
    if (status === 'fulfilled' || status === 'rejected') continue;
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
  const history = new Map<string, Stock[]>();
  const series = (row: Stock) => districtKey({ ...row, year: 0 });
  for (const stock of stocks) {
    if (!stock.priorIntent) continue;
    const key = series(stock);
    history.set(key, [...(history.get(key) ?? []), stock]);
  }
  return [...groups.values()].map((row): Demand => {
    const samples = (history.get(series(row)) ?? []).filter((sample) => sample.year <= row.year);
    let rate = row.priorIntent ? row.priorSales / row.priorIntent : 1;
    let method: Demand['method'] = row.priorIntent ? 'ratio' : 'upper bound';
    if (samples.length >= 3) {
      rate =
        samples.reduce((total, sample) => total + sample.priorIntent * sample.priorSales, 0) /
        samples.reduce((total, sample) => total + sample.priorIntent ** 2, 0);
      method = 'regression';
    }
    return { ...row, method, forecast: row.orders + row.intent * Math.min(1, rate) };
  });
}
