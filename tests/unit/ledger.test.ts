import { describe, expect, it } from 'vitest';
import { assertBalanced, transfer } from '../../src/ledger/ledger.js';

describe('assertBalanced', () => {
  it('accepts a balanced entry', () => {
    expect(() => assertBalanced(transfer('a', 'b', 1_000))).not.toThrow();
  });

  it('rejects an unbalanced entry', () => {
    expect(() =>
      assertBalanced([
        { ledgerAccountId: 'a', amount: 1_000 },
        { ledgerAccountId: 'b', amount: -999 },
      ]),
    ).toThrow(/unbalanced/);
  });

  it('rejects entries with a single posting', () => {
    expect(() => assertBalanced([{ ledgerAccountId: 'a', amount: 0 }])).toThrow(/at least two/);
  });

  it('rejects zero and fractional amounts', () => {
    expect(() => assertBalanced(transfer('a', 'b', 0))).toThrow(/Invalid/);
    expect(() => assertBalanced(transfer('a', 'b', 10.5))).toThrow(/Invalid/);
  });
});
