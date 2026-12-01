import type { RequestIdVariables } from 'hono/request-id';
import type { Logger } from 'pino';

/**
 * Hono's `Env` type for this app: the per-request values every handler can read with `c.get()`.
 * Not environment variables (see `Config`).
 */
export interface AppEnv {
  Variables: RequestIdVariables & { logger: Logger };
}
