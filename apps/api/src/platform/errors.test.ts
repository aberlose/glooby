import { createRoute, z } from '@hono/zod-openapi';
import { HTTPException } from 'hono/http-exception';
import { ProblemDetails } from '@glooby/contracts';
import { describe, expect, it } from 'vitest';
import { createTestApp } from '../../test/test-app';

/** The real app plus two test-only routes: one validating a JSON body, one that crashes. */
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
    expect(logs).toContainEqual(
      expect.objectContaining({ level: 50, requestId: body.requestId, msg: 'unhandled error' }),
    );
  });

  it('treats an HTTP exception without an error code as unexpected', async () => {
    const { request, logs } = createAppWithTestRoutes();
    const body = await expectProblem(await request('/unmapped'), 500, 'internal_error');
    expect(logs).toContainEqual(
      expect.objectContaining({ level: 50, requestId: body.requestId, msg: 'unhandled error' }),
    );
  });

  it('never sends the message of a 5xx HTTP exception', async () => {
    const { request } = createAppWithTestRoutes();
    const body = await expectProblem(await request('/server-fault'), 500, 'internal_error');
    expect(body).not.toHaveProperty('detail');
    expect(JSON.stringify(body)).not.toContain('hunter2');
  });
});
