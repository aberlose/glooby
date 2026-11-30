import { Scalar } from '@scalar/hono-api-reference';
import { healthRoutes } from './modules/health/health.routes';
import { createRouter } from './platform/router';

const openApiPath = '/openapi.json';

/** Assembles the API docs and every module's routes. */
export function createApp() {
  const app = createRouter();
  app.doc31(openApiPath, { openapi: '3.1.0', info: { title: 'Glooby API', version: '0.0.0' } });
  app.get('/docs', Scalar({ url: openApiPath }));
  return app.route('/', healthRoutes);
}

/** Type of the whole API, used by the mobile app's RPC client. */
export type AppType = ReturnType<typeof createApp>;
