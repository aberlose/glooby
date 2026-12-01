import { HealthResponse } from '@glooby/contracts';
import { expect, it } from 'vitest';
import { createTestApp } from '../../../test/test-app';

it('GET /health answers ok', async () => {
  const response = await createTestApp().request('/health');
  expect(response.status).toBe(200);
  expect(HealthResponse.parse(await response.json())).toEqual({ status: 'ok' });
});
