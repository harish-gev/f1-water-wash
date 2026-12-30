interface Bucket {
  hits: number[];
}

const globalLimiter = globalThis as typeof globalThis & {
  __f1RateBuckets?: Map<string, Bucket>;
};

function buckets(): Map<string, Bucket> {
  if (!globalLimiter.__f1RateBuckets) globalLimiter.__f1RateBuckets = new Map();
  return globalLimiter.__f1RateBuckets;
}

function prune(now: number) {
  const map = buckets();
  if (map.size < 500) return;
  for (const [key, bucket] of map) {
    if (bucket.hits.length === 0 || now - bucket.hits[bucket.hits.length - 1] > 30 * 60_000) {
      map.delete(key);
    }
  }
}

export function isRateLimited(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  prune(now);
  const bucket = buckets().get(key);
  if (!bucket) return false;
  bucket.hits = bucket.hits.filter((t) => now - t < windowMs);
  return bucket.hits.length >= limit;
}

export function recordRateLimitHit(key: string, windowMs: number): void {
  const now = Date.now();
  const bucket = buckets().get(key) ?? { hits: [] };
  bucket.hits = bucket.hits.filter((t) => now - t < windowMs);
  bucket.hits.push(now);
  buckets().set(key, bucket);
}

export function resetRateLimit(key: string): void {
  buckets().delete(key);
}

/**
 * Small in-memory limiter suitable for a single-operator deployment.
 * Vercel/serverless instances each keep their own window; pair with strong
 * passwords and HTTPS.
 */
export function checkAndRecord(
  key: string,
  limit: number,
  windowMs: number,
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const bucket = buckets().get(key) ?? { hits: [] };
  bucket.hits = bucket.hits.filter((t) => now - t < windowMs);
  if (bucket.hits.length >= limit) {
    const oldest = bucket.hits[0] ?? now;
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)),
    };
  }
  bucket.hits.push(now);
  buckets().set(key, bucket);
  return { allowed: true, retryAfterSeconds: 0 };
}
