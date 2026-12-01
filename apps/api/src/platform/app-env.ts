import type { RequestIdVariables } from 'hono/request-id';
import type { Logger } from 'pino';

/** Per-request values every handler can read with `c.get()`. */
export interface AppEnv {
  Variables: RequestIdVariables & { logger: Logger };
}
