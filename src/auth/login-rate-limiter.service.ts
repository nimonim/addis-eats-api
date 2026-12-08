import { Injectable } from '@nestjs/common';

interface AttemptBucket {
  failures: number;
  resetAtMs: number;
}

const MAX_FAILED_ATTEMPTS = 5;
const WINDOW_MS = 60_000;

@Injectable()
export class LoginRateLimiterService {
  private readonly buckets = new Map<string, AttemptBucket>();

  getRetryAfterSeconds(key: string): number | null {
    const now = Date.now();
    const bucket = this.buckets.get(key);
    if (!bucket) {
      return null;
    }
    if (now >= bucket.resetAtMs) {
      this.buckets.delete(key);
      return null;
    }
    if (bucket.failures >= MAX_FAILED_ATTEMPTS) {
      return Math.max(1, Math.ceil((bucket.resetAtMs - now) / 1000));
    }
    return null;
  }

  recordFailure(key: string): void {
    const now = Date.now();
    const existing = this.buckets.get(key);
    if (!existing || now >= existing.resetAtMs) {
      this.buckets.set(key, {
        failures: 1,
        resetAtMs: now + WINDOW_MS,
      });
      return;
    }
    existing.failures += 1;
  }

  clear(key: string): void {
    this.buckets.delete(key);
  }
}
