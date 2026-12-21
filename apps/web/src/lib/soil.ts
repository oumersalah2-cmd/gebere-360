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
