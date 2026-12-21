// In-memory UI scoping only. The API still verifies every authenticated request.
// A refreshed access token keeps the same session ID; a different login does not.
export function diagnosisSessionScope(token: string | null): string {
  if (!token) return "guest";
  if (token === "demo-token" || token.startsWith("demo-user-")) return `demo:${token}`;
  try {
    const payload = token.split(".")[1];
    const { sub, jti } = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
    if (typeof sub === "string" && typeof jti === "string") return JSON.stringify([sub, jti]);
  } catch { /* Invalid credentials will be rejected by the API. */ }
  return "invalid-session";
}

// Keep freshly submitted checks (including their thumbnail) and fill the list
// with the authenticated history that may have arrived after the submission.
export function mergeRecentChecks<T extends { id: string }>(local: T[], saved: T[], limit = 10): T[] {
  if (limit <= 0) return [];
  const seen = new Set<string>();
  const merged: T[] = [];
  for (const item of [...local, ...saved]) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    merged.push(item);
    if (merged.length >= limit) break;
  }
  return merged;
}

// Only the current assessment may update its result or delayed guidance.
export function createDiagnosisRequestTracker() {
  let generation = 0;
  return {
    start: () => ++generation,
    invalidate: () => { generation++; },
    isCurrent: (request: number) => request === generation,
  };
}
