import { NextRequest, NextResponse } from 'next/server';

interface RateBucket {
  timestamps: number[];
}

const buckets = new Map<string, RateBucket>();
const MAX_BUCKETS = 5000;
let warnedMissingRedis = false;

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
  backend?: 'upstash-redis' | 'memory';
}

export function isDistributedRateLimitConfigured(): boolean {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  return Boolean(url && token && /^https?:\/\/.+/.test(url));
}

export function resetRateLimitStore(): void {
  buckets.clear();
}

export function getClientIp(req: NextRequest | Request): string {
  const headers = req.headers;
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim().slice(0, 64);
  }
  const realIp = headers.get('x-real-ip');
  if (realIp) {
    return realIp.trim().slice(0, 64);
  }
  return 'unknown';
}

export function checkRateLimit(
  key: string,
  limit = 60,
  windowMs = 60_000
): RateLimitResult {
  const now = Date.now();
  const cutoff = now - windowMs;

  if (buckets.size > MAX_BUCKETS) {
    for (const [k, b] of buckets.entries()) {
      if (b.timestamps.length === 0 || b.timestamps[b.timestamps.length - 1] < cutoff) {
        buckets.delete(k);
      }
    }
  }

  let bucket = buckets.get(key);
  if (!bucket) {
    bucket = { timestamps: [] };
    buckets.set(key, bucket);
  }

  bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff);

  if (bucket.timestamps.length >= limit) {
    const oldest = bucket.timestamps[0] ?? now;
    const resetAt = oldest + windowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - now) / 1000));
    return {
      allowed: false,
      remaining: 0,
      resetAt,
      retryAfterSeconds,
      backend: 'memory',
    };
  }

  bucket.timestamps.push(now);
  return {
    allowed: true,
    remaining: Math.max(0, limit - bucket.timestamps.length),
    resetAt: now + windowMs,
    retryAfterSeconds: 0,
    backend: 'memory',
  };
}

/**
 * Distributed rate limiter backed by Upstash Redis REST API when configured
 * (`UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`), using an atomic
 * fixed/sliding window pipeline without adding external npm dependencies.
 * Falls back to local memory only in local dev/test or if Upstash is unreachable.
 */
export async function checkRateLimitDistributed(
  key: string,
  limit = 60,
  windowMs = 60_000
): Promise<RateLimitResult> {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (url && token && /^https?:\/\/.+/.test(url)) {
    const now = Date.now();
    const windowBucket = Math.floor(now / windowMs);
    const redisKey = `viztr:rl:${key}:${windowBucket}`;
    const ttlSeconds = Math.max(1, Math.ceil(windowMs / 1000));

    try {
      const res = await fetch(`${url.replace(/\/$/, '')}/pipeline`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify([
          ['INCR', redisKey],
          ['EXPIRE', redisKey, ttlSeconds, 'NX'],
          ['PTTL', redisKey],
        ]),
        cache: 'no-store',
      });

      if (res.ok) {
        const data = (await res.json()) as Array<{ result?: number }>;
        const count = Number(data?.[0]?.result ?? 1);
        const pttl = Number(data?.[2]?.result ?? windowMs);
        const effectiveTtlMs = pttl > 0 ? pttl : windowMs;
        const resetAt = now + effectiveTtlMs;

        if (count > limit) {
          return {
            allowed: false,
            remaining: 0,
            resetAt,
            retryAfterSeconds: Math.max(1, Math.ceil(effectiveTtlMs / 1000)),
            backend: 'upstash-redis',
          };
        }

        return {
          allowed: true,
          remaining: Math.max(0, limit - count),
          resetAt,
          retryAfterSeconds: 0,
          backend: 'upstash-redis',
        };
      }
    } catch {
      // Fall back to in-memory limiter if Upstash has a transient network error
    }
  } else if (process.env.NODE_ENV === 'production' && !warnedMissingRedis) {
    warnedMissingRedis = true;
    console.warn(
      '[Security] UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN not configured; using process-local rate-limit fallback.'
    );
  }

  return checkRateLimit(key, limit, windowMs);
}

export function rateLimitExceededResponse(result: RateLimitResult): NextResponse {
  return NextResponse.json(
    {
      success: false,
      error: 'Too many requests. Please wait a moment and try again.',
    },
    {
      status: 429,
      headers: {
        'Retry-After': String(result.retryAfterSeconds),
        'X-RateLimit-Remaining': '0',
        'X-RateLimit-Reset': String(Math.ceil(result.resetAt / 1000)),
      },
    }
  );
}
