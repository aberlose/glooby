import { describe, expect, it } from 'vitest';
import { createApp } from './app';

describe('app', () => {
  it('publishes an OpenAPI document generated from the routes', async () => {
    const response = await createApp().request('/openapi.json');
    expect(response.status).toBe(200);
    const document = (await response.json()) as {
      openapi: string;
      paths: Record<string, unknown>;
      components?: { schemas?: Record<string, unknown> };
    };
    expect(document.openapi).toBe('3.1.0');
    expect(Object.keys(document.paths)).toContain('/health');
    expect(Object.keys(document.components?.schemas ?? {})).toContain('HealthResponse');
  });

  it('serves the API reference UI', async () => {
    const response = await createApp().request('/docs');
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/html');
    expect(await response.text()).toContain('/openapi.json');
  });
});
