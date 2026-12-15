/**
 * In-memory sliding-window login rate limiter keyed by IP + normalized email.
 * Protects login and password reset endpoints against brute-force attempts.
 */

interface RateBucket {
  attempts: number;
  windowStart: number;
  lockedUntil?: number;
}

const buckets = new Map<string, RateBucket>();

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const LOCKOUT_MS = 15 * 60 * 1000;

export function checkLoginRateLimit(key: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket) {
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (bucket.lockedUntil && bucket.lockedUntil > now) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((bucket.lockedUntil - now) / 1000),
    };
  }

  if (now - bucket.windowStart > WINDOW_MS) {
    buckets.delete(key);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (bucket.attempts >= MAX_ATTEMPTS) {
    bucket.lockedUntil = now + LOCKOUT_MS;
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil(LOCKOUT_MS / 1000),
    };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordFailedLoginAttempt(key: string): void {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || now - bucket.windowStart > WINDOW_MS) {
    buckets.set(key, { attempts: 1, windowStart: now });
    return;
  }

  bucket.attempts += 1;
  if (bucket.attempts >= MAX_ATTEMPTS) {
    bucket.lockedUntil = now + LOCKOUT_MS;
  }
}

export function clearLoginRateLimit(key: string): void {
  buckets.delete(key);
}
