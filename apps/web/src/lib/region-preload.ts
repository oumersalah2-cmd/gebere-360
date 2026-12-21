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
  let pending = false;
  return () => {
    if (pending || Date.now() < nextCheck) return;
    pending = true;
    nextCheck = Date.now() + 240_000;
    // A readiness request is best-effort; don't block local camera controls.
    void (async () => {
      try {
        if (!(await check()).ok) nextCheck = 0;
      } catch {
        nextCheck = 0;
      } finally {
        pending = false;
      }
    })();
  };
}
