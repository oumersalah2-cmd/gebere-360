export function yieldDifference(advised: number | null, control: number | null) {
  if (advised === null || control === null) return null;
  const delta = advised - control;
  return { delta, percent: control > 0 ? (delta / control) * 100 : null };
}

// Both bars start at zero and share the same scale within a cohort.
export function yieldWidths(advised: number | null, control: number | null) {
  const peak = Math.max(advised ?? 0, control ?? 0);
  const width = (value: number | null) =>
    value === null ? null : peak === 0 ? 0 : (value / peak) * 100;
  return { advised: width(advised), control: width(control) };
}
