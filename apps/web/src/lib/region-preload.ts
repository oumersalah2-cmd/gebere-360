// Share only public location data. Never cache diagnoses or user details.
export function sharedRegions<T>(load: () => Promise<T[]>) {
  let pending: Promise<T[]> | undefined;
  let list: T[] = [];
  let expires = 0;
  return () => {
    if (Date.now() < expires) return Promise.resolve(list);
    pending ??= load().then(rows => {
      if (rows.length) {
        list = rows;
        expires = Date.now() + 120_000;
      }
      return rows;
    }).finally(() => { pending = undefined; });
    return pending;
  };
}

// Triggered by a visit or photo selection only. No recurring keep-alive traffic.
export function guestReadiness(check: () => Promise<Response>) {
  let nextCheck = 0;
  let pending: Promise<boolean> | undefined;
  return () => {
    if (pending) return pending;
    if (Date.now() < nextCheck) return Promise.resolve(true);
    const finish = (ok: boolean) => {
      if (ok) nextCheck = Date.now() + 240_000;
      pending = undefined;
      return ok;
    };
    pending = check().then(response => finish(response.ok), () => finish(false));
    return pending;
  };
}

// Only the public, body-free health endpoint may be retried. Never replay an
// upload, a review decision, or a purchase after an uncertain connection.
export async function readyForPhoto(check: () => Promise<boolean>,
  wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))) {
  if (await check()) return true;
  await wait(1200);
  return check();
}

// Older mobile browsers support AbortController before AbortSignal.timeout.
export function requestDeadline(ms: number): AbortSignal {
  if (typeof AbortSignal.timeout === 'function') return AbortSignal.timeout(ms);
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
}
