import { OpenAPIHono } from '@hono/zod-openapi';
import type { AppEnv } from './app-env';

/** Creates a router. Every module builds its routes with it, so they share the same behaviour. */
export function createRouter(): OpenAPIHono<AppEnv> {
  return new OpenAPIHono<AppEnv>();
}
