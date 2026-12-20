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
