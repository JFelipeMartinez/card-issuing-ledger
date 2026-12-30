export interface CreditSnapshot {
  creditLimit: number;
  outstandingBalance: number;
  openHolds: number;
}

export function availableCredit({ creditLimit, outstandingBalance, openHolds }: CreditSnapshot): number {
  return creditLimit - outstandingBalance - openHolds;
}

export type DeclineReason = 'card_blocked' | 'insufficient_credit' | 'currency_mismatch';

export function decideAuthorization(input: {
  cardStatus: 'active' | 'blocked';
  amount: number;
  credit: CreditSnapshot;
}): { approved: true } | { approved: false; reason: DeclineReason } {
  if (input.cardStatus !== 'active') return { approved: false, reason: 'card_blocked' };
  if (input.amount > availableCredit(input.credit)) return { approved: false, reason: 'insufficient_credit' };
  return { approved: true };
}
