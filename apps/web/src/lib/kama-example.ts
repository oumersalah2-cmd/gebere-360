import { calculatePolygonArea, matchesAdvice, pilotReport, price, recommendedLines, type Plan } from '@gebere/shared';

// The same fictional hectare used to check the Jimma reference pixel.
// No account IDs, saved plans, sales or field observations are used.
export const jimmaBoundary = [
  { lat: 7.6695508424, lng: 36.8295467876 }, { lat: 7.6695508424, lng: 36.8304532124 },
  { lat: 7.6704491576, lng: 36.8304532124 }, { lat: 7.6704491576, lng: 36.8295467876 },
];
export const exampleArea = calculatePolygonArea(jimmaBoundary).squareMeters / 10000;
export const fees = { testing: 100, collection: 20, transport: 10, subsidy: 40 };
export const fieldPH = 5.1;
export const referencePH = 6.06;
export type ResponseChoice = 'yes' | 'no' | 'unknown';

export function exampleReport(subsidized: boolean, affordable: ResponseChoice, includeLime: boolean,
  harvest: string) {
  const subsidy = subsidized ? fees.subsidy : 0;
  const cost = price({ ...fees, subsidy });
  const weight = Number(harvest);
  const valid = harvest.trim() !== '' && Number.isFinite(weight) && weight >= 0 && weight <= 1e8;
  const base = {
    area: exampleArea, crop: 'Teff', region: 'Oromia', zone: 'Jimma', woreda: 'Mana',
    season: 'Meher', year: 2026, kebele: 'Example', previous: 'Teff', revision: '1',
  } as const;
  const advised: Plan = {
    ...base, id: 'sample-a', plotId: 'sample-a', confirmed: true, lines: [], status: 'fulfilled',
    soil: { source: 'Example', sampleId: 'A-12', date: '2026-05-10', ph: fieldPH,
      type: 'Example', organic: 2, nitrogen: 'Example', phosphorus: 'Example', potassium: 'Example',
      cost: cost.due, affordable },
    review: {
      id: 'sample-a', revision: '1', expert: 'Example', reference: 'Example',
      health: 'Example', suitable: 'Example', timing: 'Example',
      items: [
        { kind: 'Fertilizer', product: 'F-01', rate: 50, price: 40 },
        { kind: 'Lime', product: 'L-01', rate: 20, price: 5 },
      ],
    },
    ...(valid ? { harvest: { group: 'advised', kg: weight, date: '2026-11-20' } } : {}),
  };
  const control: Plan = {
    ...base, id: 'sample-b', plotId: 'sample-b', confirmed: false, observation: true, lines: [],
    harvest: { group: 'control', kg: 2000, date: '2026-11-20' },
  };
  const advice = recommendedLines(advised)!;
  const sold = advice.filter(line => includeLime || line.kind !== 'Lime');
  const total = sold.reduce((sum, item) => sum + item.kg * item.price, 0);
  advised.lines = advice;
  advised.receipt = { lines: sold, total, reference: 'Example', date: '2026-05-15',
    cooperative: 'Example', recordedBy: 'Example' };
  return { cost, subsidy, valid, advice, total, matches: matchesAdvice(advised, sold),
    report: pilotReport([advised, control]) };
}
