import { z } from 'zod';

export const amount = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
export const currency = z.string().regex(/^[A-Z]{3}$/, 'ISO 4217 code, e.g. EUR');

export const idParams = z.object({ id: z.uuid() });
export type IdParams = z.infer<typeof idParams>;
