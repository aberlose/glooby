import { serve } from '@hono/node-server';
import { pino } from 'pino';
import { createApp } from './app';
import { loadConfig } from './platform/config';

const config = loadConfig(process.env);
const logger = pino({ level: config.LOG_LEVEL });
const server = serve({ fetch: createApp().fetch, port: config.PORT }, (info) => {
  logger.info({ port: info.port }, 'API listening');
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    logger.info({ signal }, 'shutting down');
    // server.close() waits for open requests; never let a stuck one block shutdown.
    setTimeout(() => process.exit(1), 10_000).unref();
    server.close(() => process.exit(0));
  });
}
