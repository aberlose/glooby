import { createRoute, z } from '@hono/zod-openapi';
import { ProblemDetails } from '@glooby/contracts';
import { HTTPException } from 'hono/http-exception';
import { describe, expect, it } from 'vitest';
import { createTestApp } from '../../test/test-app';

const ERROR_LEVEL = 50; // pino's numeric level for error

/** The real app plus test-only routes: one validating a JSON body, three that throw. */
function createAppWithTestRoutes() {
  const testApp = createTestApp();
  const greet = createRoute({
    method: 'post',
    path: '/greet',
    request: {
      body: { content: { 'application/json': { schema: z.object({ name: z.string() }) } } },
    },
    responses: { 200: { description: 'Greeting' } },
  });
  testApp.app
    .openapi(greet, (c) => c.text(`Hello, ${c.req.valid('json').name}`))
    .get('/crash', () => {
      throw new Error('database password is hunter2');
    })
    .get('/unmapped', () => {
      throw new HTTPException(401);
    })
    .get('/server-fault', () => {
      throw new HTTPException(503, { message: 'database password is hunter2' });
    });
  return testApp;
}

async function expectProblem(response: Response, status: number, code: string) {
  expect(response.status).toBe(status);
  expect(response.headers.get('content-type')).toBe('application/problem+json');
  const body = ProblemDetails.parse(await response.json());
  expect(body).toMatchObject({ type: 'about:blank', status, code });
  expect(body.requestId).toBe(response.headers.get('x-request-id'));
  return body;
}

function expectUnhandledErrorLogged(logs: Record<string, unknown>[], requestId: string) {
  expect(logs).toContainEqual(
    expect.objectContaining({ level: ERROR_LEVEL, requestId, msg: 'unhandled error' }),
  );
}

describe('error responses', () => {
  it('answers an unknown route with a not_found problem', async () => {
    const { request } = createTestApp();
    await expectProblem(await request('/nope'), 404, 'not_found');
  });

  it('lists each invalid field in a validation_failed problem', async () => {
    const { request } = createAppWithTestRoutes();
    const response = await request('/greet', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 42 }),
    });
    const body = await expectProblem(response, 400, 'validation_failed');
    expect(body.errors).toEqual([{ path: 'name', message: expect.any(String) as string }]);
  });

  it('answers malformed JSON with a validation_failed problem', async () => {
    const { request } = createAppWithTestRoutes();
    const response = await request('/greet', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"name":',
    });
    await expectProblem(response, 400, 'validation_failed');
  });

  it('hides an unexpected error from the client and logs it', async () => {
    const { request, logs } = createAppWithTestRoutes();
    const response = await request('/crash');
    const body = await expectProblem(response, 500, 'internal_error');
    expect(JSON.stringify(body)).not.toContain('hunter2');
    expectUnhandledErrorLogged(logs, body.requestId);
  });

  it('treats an HTTP exception without an error code as unexpected', async () => {
    const { request, logs } = createAppWithTestRoutes();
    const body = await expectProblem(await request('/unmapped'), 500, 'internal_error');
    expectUnhandledErrorLogged(logs, body.requestId);
  });

  it('never sends the message of a 5xx HTTP exception', async () => {
    const { request } = createAppWithTestRoutes();
    const body = await expectProblem(await request('/server-fault'), 500, 'internal_error');
    expect(body).not.toHaveProperty('detail');
    expect(JSON.stringify(body)).not.toContain('hunter2');
  });
});
