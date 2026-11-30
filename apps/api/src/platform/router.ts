import { OpenAPIHono } from '@hono/zod-openapi';

/** Creates a router. Every module builds its routes with it, so they share the same behaviour. */
export function createRouter(): OpenAPIHono {
  return new OpenAPIHono();
}
