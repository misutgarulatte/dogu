export const DAILY_QUOTA = 1_000_000_000;

const MAX_ATTEMPTS = 6;

export function quotaKey(now: Date): string {
  return `quota/${now.toISOString().slice(0, 10)}`;
}

/** Adds `bytes` to the day's total, or returns false if that would exceed the quota. */
export function reserve(bucket: R2Bucket, key: string, bytes: number): Promise<boolean> {
  return add(bucket, key, bytes, DAILY_QUOTA);
}

export async function release(bucket: R2Bucket, key: string, bytes: number): Promise<void> {
  await add(bucket, key, -bytes, Infinity);
}

/**
 * Adds `delta` to the total, or returns false if the result would exceed `limit`.
 * R2 has no counters, so this is a compare-and-swap loop on the object's etag.
 */
async function add(bucket: R2Bucket, key: string, delta: number, limit: number): Promise<boolean> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    if (attempt > 0) await scheduler.wait(2 ** attempt * 50 * (0.5 + Math.random()));

    const current = await bucket.get(key);
    const total = (current ? Number(await current.text()) : 0) + delta;
    if (total > limit) return false;

    const onlyIf = current ? { etagMatches: current.etag } : new Headers({ "If-None-Match": "*" });
    try {
      if (await bucket.put(key, String(total), { onlyIf })) return true;
    } catch (error) {
      // R2 limits writes to a single key to about one per second.
      console.warn("Quota write failed", error);
    }
  }
  throw new Error("Could not update the quota");
}
