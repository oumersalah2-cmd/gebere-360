import { z } from 'zod';
import { planFields } from './planning.js';

const text = z.string().trim().min(1).max(90);
const fee = z.number().min(0).max(1000000).multipleOf(0.01);
export const offerSchema = z
  .object({
    name: text,
    location: text,
    contact: text,
    panel: text,
    days: z.number().int().min(1).max(365),
    testing: fee,
    collection: fee,
    transport: fee,
    subsidy: fee,
    sponsor: z.string().trim().max(90).default(''),
  })
  .refine(
    (o) => !o.subsidy || (o.sponsor && price(o).due >= 0),
    'Check subsidy amount and sponsor.',
  );
export type Offer = z.infer<typeof offerSchema>;
export function price(
  o: Record<'testing' | 'collection' | 'transport' | 'subsidy', number>,
) {
  const gross = Math.round((o.testing + o.collection + o.transport) * 100);
  return {
    total: gross / 100,
    due: (gross - Math.round(o.subsidy * 100)) / 100,
  };
}
export const stages = [
  'requested',
  'collected',
  'transit',
  'received',
  'analysis',
  'reported',
  'verified',
  'rejected',
  'cancelled',
] as const;
export type Stage = (typeof stages)[number];
export type Lab = { id: string; active: boolean; data: Offer };
export type SampleRecord = {
  id: string;
  plotId: string;
  version: number;
  labId: string;
  data: {
    offer: Offer;
    plot: string;
    affordable: 'yes' | 'no' | 'unknown';
    events: { stage: Stage; at: string; note: string }[];
    result?: NonNullable<import('./planning.js').Plan['soil']>;
  };
};
export type LabView = { admin: boolean; labs: Lab[]; samples: SampleRecord[] };
export const labAction = z.discriminatedUnion('action', [
  z.object({ action: z.literal('publish'), offer: offerSchema }),
  z.object({ action: z.literal('pause'), id: text, active: z.boolean() }),
  z.object({
    action: z.literal('request'),
    labId: text,
    plotId: text,
    affordable: z.enum(['yes', 'no', 'unknown']),
  }),
  z.object({
    action: z.literal('advance'),
    id: text,
    version: z.number().int(),
    stage: z.enum(stages),
    note: z.string().trim().max(240).default(''),
    result: planFields.shape.soil
      .unwrap()
      .omit({
        sampleId: true,
        cost: true,
        affordable: true,
        source: true,
        date: true,
      })
      .optional(),
  }),
]);
export function timing(s: SampleRecord, now = Date.now()) {
  const events = s.data.events,
    last = events[events.length - 1];
  const end = ['verified', 'cancelled', 'rejected'].includes(last.stage)
    ? Date.parse(last.at)
    : now;
  const start = Date.parse(events[0].at),
    due = start + s.data.offer.days * 86400000;
  return {
    due,
    hours: Math.max(0, Math.floor((end - start) / 3600000)),
    late: end > due,
  };
}
