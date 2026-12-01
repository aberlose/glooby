import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createTestApp } from '../test/test-app';

const OpenApiDocument = z.object({
  openapi: z.string(),
  paths: z.record(z.string(), z.unknown()),
  components: z.object({ schemas: z.record(z.string(), z.unknown()) }),
});

function expectSecurityHeaders(response: Response) {
  expect(response.headers.get('x-content-type-options')).toBe('nosniff');
  expect(response.headers.get('strict-transport-security')).toContain('max-age=');
  expect(response.headers.get('x-frame-options')).toBe('SAMEORIGIN');
}

describe('app', () => {
  it('sends security headers', async () => {
    expectSecurityHeaders(await createTestApp().request('/health'));
  });

  it('keeps security headers on error responses', async () => {
    const testApp = createTestApp({ RATE_LIMIT_PER_MINUTE: 2 });
    testApp.app.get('/crash', () => {
      throw new Error('boom');
    });
    const { request } = testApp;
    const crash = await request('/crash'); // 500
    expect(crash.status).toBe(500);
    expectSecurityHeaders(crash);
    const missing = await request('/nope'); // 404
    expect(missing.status).toBe(404);
    expectSecurityHeaders(missing);
    const limited = await request('/health'); // 429: over the limit of 2
    expect(limited.status).toBe(429);
    expectSecurityHeaders(limited);
  });

  it('grants no cross-origin access to browsers', async () => {
    const response = await createTestApp().request('/health', {
      headers: { origin: 'https://evil.example' },
    });
    expect(response.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('publishes an OpenAPI document generated from the routes', async () => {
    const response = await createTestApp().request('/openapi.json');
    expect(response.status).toBe(200);
    const document = OpenApiDocument.parse(await response.json());
    expect(document.openapi).toBe('3.1.0');
    expect(Object.keys(document.paths)).toContain('/health');
    expect(Object.keys(document.components.schemas)).toContain('HealthResponse');
  });

  it('serves the API reference UI', async () => {
    const response = await createTestApp().request('/docs');
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/html');
    expect(await response.text()).toContain('/openapi.json');
  });
});
