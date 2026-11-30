import { createRoute } from '@hono/zod-openapi';
import { HealthResponse } from '@glooby/contracts';
import { createRouter } from '../../platform/router';

const getHealth = createRoute({
  method: 'get',
  path: '/health',
  summary: 'Liveness check',
  responses: {
    200: {
      description: 'The API is running.',
      content: { 'application/json': { schema: HealthResponse } },
    },
  },
});

/** Liveness route, used by local checks and, later, the hosting platform's health checks. */
export const healthRoutes = createRouter().openapi(getHealth, (c) => c.json({ status: 'ok' }, 200));
