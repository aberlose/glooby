import { HealthResponse } from '@glooby/contracts';
import { expect, it } from 'vitest';
import { createApp } from '../../app';

it('GET /health answers ok', async () => {
  const response = await createApp().request('/health');
  expect(response.status).toBe(200);
  expect(HealthResponse.parse(await response.json())).toEqual({ status: 'ok' });
});
