import type { MiddlewareHandler } from 'hono';
import { pino, type DestinationStream, type Logger } from 'pino';
import type { Config } from './config';
import type { AppEnv } from './app-env';

/** Creates the root logger: one JSON object per line on stdout, or on `destination`. */
export function createLogger(
  config: Pick<Config, 'LOG_LEVEL'>,
  destination?: DestinationStream,
): Logger {
  return pino({ level: config.LOG_LEVEL }, destination);
}

/**
 * Gives each request a child logger tagged with its request ID, and logs one line when the
 * request completes. Must run after the request ID middleware.
 */
export function requestLogger(root: Logger): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const logger = root.child({ requestId: c.get('requestId') });
    c.set('logger', logger);
    const start = performance.now();
    await next();
    logger.info(
      {
        method: c.req.method,
        path: c.req.path,
        status: c.res.status,
        durationMs: Math.round(performance.now() - start),
      },
      'request completed',
    );
  };
}
