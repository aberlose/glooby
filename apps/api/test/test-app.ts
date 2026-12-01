import { createApp } from '../src/app';
import { createLogger } from '../src/platform/logger';

/** Builds the real app, capturing its log lines in `logs`. */
export function createTestApp() {
  const logs: Record<string, unknown>[] = [];
  const logger = createLogger(
    { LOG_LEVEL: 'info' },
    {
      write: (line: string) => {
        logs.push(JSON.parse(line) as Record<string, unknown>);
      },
    },
  );
  const app = createApp({ logger });
  const request = (path: string, init?: RequestInit) => app.request(path, init);
  return { app, logs, request };
}
