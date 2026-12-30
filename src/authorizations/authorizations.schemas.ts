import { z } from 'zod';
import { amount, currency } from '../http/schemas.js';

export const authorizeBody = z.object({
  cardToken: z.string().min(1),
  amount,
  currency,
  merchantName: z.string().min(1).max(200),
});
export type AuthorizeBody = z.infer<typeof authorizeBody>;

export const captureBody = z.object({ amount: amount.optional() }).default({});
export type CaptureBody = z.infer<typeof captureBody>;

export const refundBody = z.object({ amount });
export type RefundBody = z.infer<typeof refundBody>;
