import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createTestApp } from '../test/test-app';

const OpenApiDocument = z.object({
  openapi: z.string(),
  paths: z.record(z.string(), z.unknown()),
  components: z.object({ schemas: z.record(z.string(), z.unknown()) }),
});

describe('app', () => {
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
