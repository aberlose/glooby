import { createApp } from '../src/app';
import { loadConfig, type Config } from '../src/platform/config';
import { createLogger } from '../src/platform/logger';

/**
 * Builds the real app with default configuration, capturing its log lines in `logs`.
 * `request` simulates a client connecting from `ip`, which the rate limiter keys on; `null`
 * simulates a client whose address is unknown.
 */
export function createTestApp(overrides: Partial<Config> = {}) {
  const logs: Record<string, unknown>[] = [];
  const config = { ...loadConfig({}), ...overrides };
  const logger = createLogger(config, {
    write: (line: string) => {
      logs.push(JSON.parse(line) as Record<string, unknown>);
    },
  });
  const app = createApp({ config, logger });
  const request = (path: string, init?: RequestInit, ip: string | null = '203.0.113.1') =>
    app.request(path, init, { incoming: { socket: ip === null ? {} : { remoteAddress: ip } } });
  return { app, logs, request };
}
