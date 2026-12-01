import { z } from 'zod';

/**
 * Stable, machine-readable error codes. Clients translate them; never rename or reuse one.
 */
export const ErrorCode = z.enum([
  'validation_failed',
  'not_found',
  'rate_limited',
  'internal_error',
]);
export type ErrorCode = z.infer<typeof ErrorCode>;

/**
 * Error body of every failed API call: RFC 9457 Problem Details plus Glooby extensions.
 */
export const ProblemDetails = z.object({
  type: z.string(),
  title: z.string(),
  status: z.int(),
  detail: z.string().optional(),
  code: ErrorCode,
  requestId: z.string(),
  errors: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
});
export type ProblemDetails = z.infer<typeof ProblemDetails>;
