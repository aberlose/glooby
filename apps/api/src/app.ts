import { Scalar } from '@scalar/hono-api-reference';
import { requestId } from 'hono/request-id';
import { secureHeaders } from 'hono/secure-headers';
import type { Logger } from 'pino';
import { healthRoutes } from './modules/health/health.routes';
import type { Config } from './platform/config';
import { handleError, handleNotFound } from './platform/errors';
import { requestLogger } from './platform/logger';
import { rateLimit } from './platform/rate-limit';
import { createRouter } from './platform/router';

const openApiPath = '/openapi.json';

/**
 * What `createApp()` needs from its caller: the server passes the real ones, tests capture the
 * logger's output and override the config.
 */
export interface AppDependencies {
  config: Config;
  logger: Logger;
}

/** Assembles the platform middleware, the API docs and every module's routes. */
export function createApp({ config, logger }: AppDependencies) {
  const app = createRouter();
  app.use(
    requestId(),
    requestLogger(logger),
    secureHeaders(),
    rateLimit(config.RATE_LIMIT_PER_MINUTE),
  );
  app.notFound(handleNotFound);
  app.onError(handleError);
  app.doc31(openApiPath, { openapi: '3.1.0', info: { title: 'Glooby API', version: '0.0.0' } });
  app.get('/docs', Scalar({ url: openApiPath }));
  return app.route('/', healthRoutes);
}

/** Type of the whole API, used by the mobile app's RPC client. */
export type AppType = ReturnType<typeof createApp>;
