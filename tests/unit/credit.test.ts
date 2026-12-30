import { describe, expect, it } from 'vitest';
import { availableCredit, decideAuthorization } from '../../src/domain/credit.js';

describe('credit decisions', () => {
  const credit = { creditLimit: 100_000, outstandingBalance: 30_000, openHolds: 20_000 };

  it('computes available credit', () => {
    expect(availableCredit(credit)).toBe(50_000);
  });

  it('approves a purchase that fits', () => {
    expect(decideAuthorization({ cardStatus: 'active', amount: 50_000, credit })).toEqual({ approved: true });
  });

  it('declines a purchase above available credit', () => {
    expect(decideAuthorization({ cardStatus: 'active', amount: 50_001, credit })).toEqual({
      approved: false,
      reason: 'insufficient_credit',
    });
  });

  it('declines when the card is blocked', () => {
    expect(decideAuthorization({ cardStatus: 'blocked', amount: 1, credit })).toEqual({
      approved: false,
      reason: 'card_blocked',
    });
  });
});
