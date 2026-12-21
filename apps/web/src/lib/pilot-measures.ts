// Missing responses are not negative responses. Keep the denominator visible.
export function pilotRate(count: number, total: number) {
  if (!total) return null;
  return { percentage: Number(((count / total) * 100).toFixed(1)), count, total };
}
