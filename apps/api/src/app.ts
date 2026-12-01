import { Scalar } from '@scalar/hono-api-reference';
import { requestId } from 'hono/request-id';
import type { Logger } from 'pino';
import { healthRoutes } from './modules/health/health.routes';
import { handleError, handleNotFound } from './platform/errors';
import { requestLogger } from './platform/logger';
import { createRouter } from './platform/router';

const openApiPath = '/openapi.json';

/** What `createApp()` needs from its caller: the server injects real ones, tests capture them. */
export interface AppDependencies {
  logger: Logger;
}

/** Assembles the platform middleware, the API docs and every module's routes. */
export function createApp({ logger }: AppDependencies) {
  const app = createRouter();
  app.use(requestId(), requestLogger(logger));
  app.notFound(handleNotFound);
  app.onError(handleError);
  app.doc31(openApiPath, { openapi: '3.1.0', info: { title: 'Glooby API', version: '0.0.0' } });
  app.get('/docs', Scalar({ url: openApiPath }));
  return app.route('/', healthRoutes);
}

/** Type of the whole API, used by the mobile app's RPC client. */
export type AppType = ReturnType<typeof createApp>;
