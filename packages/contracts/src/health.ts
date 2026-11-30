import { z } from 'zod';

/** Body of `GET /health`: the API process is up. */
export const HealthResponse = z.object({ status: z.literal('ok') }).meta({ id: 'HealthResponse' });
export type HealthResponse = z.infer<typeof HealthResponse>;
