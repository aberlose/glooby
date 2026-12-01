import type { Hook } from '@hono/zod-openapi';
import type { ErrorCode, ProblemDetails } from '@glooby/contracts';
import type { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import type { AppEnv } from './app-env';

const problems = {
  validation_failed: { status: 400, title: 'Bad Request' },
  not_found: { status: 404, title: 'Not Found' },
  rate_limited: { status: 429, title: 'Too Many Requests' },
  internal_error: { status: 500, title: 'Internal Server Error' },
} as const satisfies Record<ErrorCode, { status: ContentfulStatusCode; title: string }>;

type ProblemExtras = Pick<ProblemDetails, 'detail' | 'errors'>;

/** Sends an RFC 9457 Problem Details response for a Glooby error code. */
export function problem(c: Context<AppEnv>, code: ErrorCode, extras: ProblemExtras = {}): Response {
  const { status, title } = problems[code];
  const body: ProblemDetails = {
    type: 'about:blank',
    title,
    status,
    code,
    requestId: c.get('requestId'),
    ...extras,
  };
  return c.json(body, status, { 'Content-Type': 'application/problem+json' });
}

// Each status in `problems` belongs to exactly one code; keep it that way so this lookup is
// unambiguous.
function codeForStatus(status: number): ErrorCode | undefined {
  return (Object.keys(problems) as ErrorCode[]).find((code) => problems[code].status === status);
}

/** Answers unknown routes. */
export function handleNotFound(c: Context<AppEnv>): Response {
  return problem(c, 'not_found');
}

/**
 * Answers every error thrown by a handler. HTTP exceptions with a 4xx status that has an error
 * code become that problem; everything else is logged and hidden from the client: its message
 * may contain internal details. Add an `ErrorCode` before throwing a new 4xx status.
 */
export function handleError(error: Error, c: Context<AppEnv>): Response {
  if (error instanceof HTTPException && error.status < 500) {
    const code = codeForStatus(error.status);
    if (code) return problem(c, code, { detail: error.message });
  }
  c.get('logger').error({ err: error }, 'unhandled error');
  return problem(c, 'internal_error');
}

/** Turns a failed request validation into a `validation_failed` problem listing each issue. */
export const validationHook: Hook<unknown, AppEnv, string, Response | undefined> = (result, c) => {
  if (result.success) return undefined;
  return problem(c, 'validation_failed', {
    errors: result.error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    })),
  });
};
