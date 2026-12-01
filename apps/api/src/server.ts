import { serve } from '@hono/node-server';
import { createApp } from './app';
import { loadConfig } from './platform/config';
import { createLogger } from './platform/logger';

const config = loadConfig(process.env);
const logger = createLogger(config);
const server = serve({ fetch: createApp({ config, logger }).fetch, port: config.PORT }, (info) => {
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
