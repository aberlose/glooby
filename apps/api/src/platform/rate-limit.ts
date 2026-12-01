import { getConnInfo } from '@hono/node-server/conninfo';
import type { MiddlewareHandler } from 'hono';
import { rateLimiter } from 'hono-rate-limiter';
import type { AppEnv } from './app-env';
import { problem } from './errors';

/**
 * Limits each client IP address to `limitPerMinute` requests per minute. Counters live in
 * memory, so the limit applies per server instance. Clients without a known address share one
 * counter.
 */
export function rateLimit(limitPerMinute: number): MiddlewareHandler<AppEnv> {
  return rateLimiter<AppEnv>({
    windowMs: 60_000,
    limit: limitPerMinute,
    standardHeaders: 'draft-7',
    keyGenerator: (c) => getConnInfo(c).remote.address ?? 'unknown',
    handler: (c) => problem(c, 'rate_limited'),
  });
}
