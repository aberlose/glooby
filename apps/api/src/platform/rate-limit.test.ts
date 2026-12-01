import { ProblemDetails } from '@glooby/contracts';
import { describe, expect, it } from 'vitest';
import { createTestApp } from '../../test/test-app';

describe('rate limiting', () => {
  it('answers a client over its limit with a rate_limited problem', async () => {
    const { request } = createTestApp({ RATE_LIMIT_PER_MINUTE: 2 });
    await request('/health');
    await request('/health');
    const response = await request('/health');
    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).toMatch(/^\d+$/);
    const body = ProblemDetails.parse(await response.json());
    expect(body.code).toBe('rate_limited');
    expect(body.requestId).toBe(response.headers.get('x-request-id'));
  });

  it('announces the limit in standard headers', async () => {
    const { request } = createTestApp({ RATE_LIMIT_PER_MINUTE: 5 });
    const response = await request('/health');
    expect(response.headers.get('ratelimit-policy')).toBe('5;w=60');
    expect(response.headers.get('ratelimit')).toMatch(/^limit=5, remaining=4, reset=\d+$/);
  });

  it('counts each client IP address separately', async () => {
    const { request } = createTestApp({ RATE_LIMIT_PER_MINUTE: 1 });
    await request('/health', undefined, '203.0.113.1');
    const response = await request('/health', undefined, '203.0.113.2');
    expect(response.status).toBe(200);
  });

  it('puts clients without a known address in one shared bucket', async () => {
    const { request } = createTestApp({ RATE_LIMIT_PER_MINUTE: 1 });
    await request('/health', undefined, null);
    const response = await request('/health', undefined, null);
    expect(response.status).toBe(429);
  });
});
