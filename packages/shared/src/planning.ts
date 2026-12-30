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
  kind: z.enum(['Seed', 'Fertilizer', 'Lime', 'Other']),
  product: label,
  kg: amount.positive(),
});
export const planFields = district.extend({
  plotId: label,
  kebele: label,
  previous: label,
  lines: z.array(line).max(10),
  observation: z.boolean().optional(),
  confirmed: z.boolean(),
  sms: z.boolean().optional(),
  soil: z
    .object({
      sampleId: label.optional(),
      cost: amount.optional(),
      affordable: z.enum(['yes', 'no', 'unknown']).optional(),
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
  (plan) =>
    plan.observation
      ? !plan.confirmed && !plan.soil && !plan.lines.length
      : plan.lines.length > 0 || (plan.soil && !plan.confirmed),
  'Add inputs or submit a soil test without a pre-order.',
);
export const stockSchema = district.merge(line.omit({ kg: true })).extend({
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
const pastDate = z
  .string()
  .date()
  .refine((day) => Date.parse(day) <= Date.now());
export const harvestSchema = z.object({
  date: pastDate,
  kg: amount,
  group: z.enum(['advised', 'control', 'unassigned']),
});
export const receiptSchema = z.object({
  cooperative: label,
  reference: label,
  total: amount,
  date: pastDate,
  lines: z.array(line).min(1).max(10),
});
export type Plan = z.infer<typeof planSchema> & {
  id: string;
  revision: string;
  area: number;
  harvest?: z.infer<typeof harvestSchema>;
  receipt?: Omit<z.infer<typeof receiptSchema>, 'lines'> & { recordedBy: string; lines?: Plan['lines'] };
  reviewedBy?: string;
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
  pilot?: ReturnType<typeof pilotReport>;
  supportsPilot?: boolean;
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
  for (const {
    harvest,
    status,
    region,
    zone,
    woreda,
    year,
    season,
    crop,
    confirmed,
    lines,
  } of plans) {
    if (harvest || status === 'fulfilled' || status === 'rejected') continue;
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

export function recommendedLines(plan: Plan) {
  return plan.review?.items.map((item) => ({
    ...item,
    kg: Number((item.rate * plan.area).toFixed(3)),
  }));
}

// Compare totals by product and category, regardless of ordering or split lines.
export function matchesAdvice(plan: Plan, supplied = plan.lines) {
  const advice = recommendedLines(plan);
  if (!advice) return null;
  const totals = (lines: Plan['lines']) => {
    const sums = new Map<string, number>();
    for (const line of lines) {
      const key = JSON.stringify([line.kind, line.product.toLowerCase()]);
      sums.set(key, (sums.get(key) ?? 0) + line.kg);
    }
    return sums;
  };
  const ordered = totals(supplied),
    expected = totals(advice);
  return (
    ordered.size === expected.size &&
    [...expected].every(([key, kg]) => Math.abs((ordered.get(key) ?? -1) - kg) < 0.000001)
  );
}

export function pilotReport(plans: Plan[]) {
  const tests = new Map<string, NonNullable<Plan['soil']>>();
  const groups = new Map<string, { label: string; advised: number[]; control: number[] }>();
  let limeRecommended = 0,
    limeMatched = 0;
  let receipts = 0,
    unitemized = 0,
    compared = 0,
    matched = 0;
  for (const plan of plans) {
    const { soil, harvest, crop, season, year, woreda, region, zone } = plan;
    if (soil) tests.set(JSON.stringify([plan.plotId, soil.source, soil.date, soil.sampleId]), soil);
    if (plan.receipt) {
      receipts++;
      const sold = plan.receipt.lines;
      if (!sold?.length) unitemized++;
      const match = sold?.length ? matchesAdvice(plan, sold) : null;
      if (sold?.length && plan.review?.items.some((i) => i.kind === 'Lime')) {
        limeRecommended++;
        if (
          matchesAdvice({
            ...plan,
            lines: sold.filter((i) => i.kind === 'Lime'),
            review: { ...plan.review, items: plan.review.items.filter((i) => i.kind === 'Lime') },
          })
        )
          limeMatched++;
      }
      if (match !== null) {
        compared++;
        if (match) matched++;
      }
    }
    if (harvest && harvest.group !== 'unassigned' && plan.area > 0) {
      const label = [region, zone, woreda, crop, season, year].join(' · ');
      const key = label.toLowerCase();
      const row = groups.get(key) ?? { label, advised: [], control: [] };
      row[harvest.group].push(harvest.kg / plan.area);
      groups.set(key, row);
    }
  }
  const mean = (values: number[]) =>
    values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
  const samples = [...tests.values()];
  return {
    plots: new Set(plans.filter((p) => p.soil).map((p) => p.plotId)).size,
    tests: samples.length,
    meanCost: mean(samples.flatMap((s) => (s.cost === undefined ? [] : [s.cost]))),
    affordable: samples.filter((s) => s.affordable === 'yes').length,
    responses: samples.filter((s) => s.affordable === 'yes' || s.affordable === 'no').length,
    receipts,
    unitemized,
    limeRecommended,
    limeMatched,
    compared,
    matched,
    yields: [...groups.values()].map((g) => ({
      label: g.label,
      advised: mean(g.advised),
      control: mean(g.control),
      advisedCount: g.advised.length,
      controlCount: g.control.length,
    })),
  };
}
