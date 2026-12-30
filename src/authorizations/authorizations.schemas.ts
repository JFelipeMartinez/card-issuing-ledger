import { z } from 'zod';
import { amount, currency } from '../http/schemas.js';

export const authorizeBody = z.object({
  cardToken: z.string().min(1),
  amount,
  currency,
  merchantName: z.string().min(1).max(200),
});
export type AuthorizeBody = z.infer<typeof authorizeBody>;
