import { describe, expect, it } from 'vitest';
import { createTestApp } from '../../test/test-app';

describe('request logging', () => {
  it('logs each request once, tagged with the request ID returned to the client', async () => {
    const { request, logs } = createTestApp();
    const response = await request('/health');
    const requestId = response.headers.get('x-request-id');
    expect(requestId).toMatch(/^[0-9a-f-]{36}$/);
    expect(logs).toEqual([
      expect.objectContaining({
        requestId,
        method: 'GET',
        path: '/health',
        status: 200,
        msg: 'request completed',
      }),
    ]);
  });

  it('keeps a well-formed request ID sent by the client', async () => {
    const { request } = createTestApp();
    const response = await request('/health', { headers: { 'x-request-id': 'client-id-123' } });
    expect(response.headers.get('x-request-id')).toBe('client-id-123');
  });

  it('replaces a request ID that could forge log lines', async () => {
    const { request } = createTestApp();
    const response = await request('/health', {
      headers: { 'x-request-id': 'abc" level=error msg="forged' },
    });
    expect(response.headers.get('x-request-id')).toMatch(/^[0-9a-f-]{36}$/);
  });
});
