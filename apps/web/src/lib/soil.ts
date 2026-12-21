import type { LandRecord, Plan, PlanningView } from "@gebere/shared";
export const blank = {
  plot: "",
  district: "",
  crop: "",
  area: "",
  map: "",
  ph: "",
  date: "",
  lab: "",
  fee: "",
  product: "",
  rate: "",
  price: "",
  bought: "",
  harvest: "",
  group: "advised",
};
export type RecordFields = typeof blank;
export function numeric(value: string, max = 1e9) {
  const n = Number(value);
  return value.trim() && Number.isFinite(n) && n >= 0 && n <= max ? n : null;
}
export function soilPlan(f: RecordFields, today: string) {
  const ph = numeric(f.ph, 14),
    map = numeric(f.map, 14),
    area = numeric(f.area, 100000);
  const tested = !!(
    area &&
    f.plot.trim() &&
    f.crop.trim() &&
    f.district.trim() &&
    f.lab.trim() &&
    ph !== null &&
    /^\d{4}-\d{2}-\d{2}$/.test(f.date) &&
    f.date <= today &&
    Number.isFinite(Date.parse(f.date)) &&
    new Date(f.date).toISOString().slice(0, 10) === f.date
  );
  const rate = numeric(f.rate),
    price = numeric(f.price),
    bought = numeric(f.bought),
    harvest = numeric(f.harvest);
  const kg =
    tested && f.product.trim() && rate !== null && area
      ? +(area * rate).toFixed(3)
      : null;
  return {
    tested,
    kg,
    acid: tested && ph !== null && ph < 5.5,
    difference:
      tested && map !== null && ph !== null ? +(ph - map).toFixed(2) : null,
    cost: kg !== null && price !== null ? +(kg * price).toFixed(2) : null,
    gap: kg !== null && bought !== null ? +(bought - kg).toFixed(3) : null,
    yieldPerHa:
      tested && area && harvest !== null ? +(harvest / area).toFixed(2) : null,
  };
}
export function exportRecord(f: RecordFields, today: string) {
  const row = { ...f, ...soilPlan(f, today) };
  return [
    Object.keys(row).join(","),
    Object.values(row)
      .map((value) => {
        const raw = String(value ?? "");
        const safe =
          typeof value === "string" && /^[\s]*[=+@-]/.test(raw)
            ? "'" + raw
            : raw;
        return '"' + safe.replaceAll('"', '""') + '"';
      })
      .join(","),
  ].join("\r\n");
}

export function savedSoilRows(plots: LandRecord[], plans: Plan[]) {
  return plans.flatMap((plan) => {
    const plot = plots.find((p) => p.id === plan.plotId);
    if (
      !plot ||
      plot.areaHectares !== plan.area ||
      !plan.soil ||
      (plot.crop?.trim() &&
        plot.crop.trim().toLowerCase() !== plan.crop.trim().toLowerCase())
    )
      return [];
    const data = {
      ...blank,
      plot: plot.plotName,
      district: plan.woreda,
      crop: plan.crop,
      area: String(plan.area),
      ph: String(plan.soil.ph),
      date: plan.soil.date,
      lab: plan.soil.source,
    };
    const label = [plot.plotName, plan.year, plan.season, plan.crop].join(
      " · ",
    );
    return (
      plan.review?.items.map((item) => ({
        plot,
        expert: [
          plan.review?.expert,
          plan.review?.reference,
          plan.review?.timing,
          plan.review?.health,
        ]
          .filter(Boolean)
          .join(" · "),
        label: label + " · " + item.product,
        data: {
          ...data,
          product: item.product,
          rate: String(item.rate),
          price: String(item.price),
        },
      })) ?? [{ label, data, plot, expert: "" }]
    );
  });
}

export async function loadSoilRecords(
  land: Promise<LandRecord[]>,
  planning: Promise<{ data?: PlanningView }>,
) {
  const [plots, result] = await Promise.all([land, planning]);
  if (!result.data) throw new Error("Saved plans unavailable");
  return { plots, rows: savedSoilRows(plots, result.data.plans) };
}

// A plot can have several seasons or products. Never pick a rate by row order.
export function plotWorksheet(
  plot: LandRecord,
  rows: { plot: LandRecord; data: RecordFields; expert: string }[],
) {
  const matching = rows.filter((row) => row.plot.id === plot.id);
  if (matching.length === 1)
    return { data: matching[0].data, expert: matching[0].expert };
  return {
    data: {
      ...blank,
      plot: plot.plotName,
      crop: plot.crop ?? "",
      area: String(plot.areaHectares),
    },
    expert: "",
  };
}
