export function yieldDifference(advised: number | null, control: number | null) {
  if (advised === null || control === null) return null;
  const delta = advised - control;
  return { delta, percent: control > 0 ? (delta / control) * 100 : null };
}
