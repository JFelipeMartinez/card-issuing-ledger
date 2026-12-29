import { z } from 'zod';
import { currency } from '../http/schemas.js';

export const createAccountBody = z.object({
  holderName: z.string().min(1).max(200),
  currency,
  creditLimit: z.number().int().nonnegative(),
});
export type CreateAccountBody = z.infer<typeof createAccountBody>;

export const cardStatusBody = z.object({ status: z.enum(['active', 'blocked']) });
export type CardStatusBody = z.infer<typeof cardStatusBody>;
