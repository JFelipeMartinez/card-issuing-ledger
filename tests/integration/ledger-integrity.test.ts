import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { useTestApp } from './helpers.js';

const { ctx, post, setupCard, authorizeRequest } = useTestApp();

async function capturedPurchase() {
  const { card } = await setupCard();
  const auth = (await authorizeRequest(card.token, 1_000)).body;
  return (await post(`/authorizations/${auth.id}/capture`)).body;
}

describe('ledger integrity', () => {
  it('keeps the whole ledger balanced (trial balance = 0)', async () => {
    await capturedPurchase();
    const { rows } = await ctx.pool.query<{ total: number }>(
      'SELECT COALESCE(SUM(amount), 0)::bigint AS total FROM postings',
    );
    expect(rows[0]!.total).toBe(0);
  });

  it('rejects an unbalanced entry at the database level', async () => {
    const client = await ctx.pool.connect();
    try {
      await client.query('BEGIN');
      const { rows: account } = await client.query<{ id: string }>(
        `INSERT INTO ledger_accounts (code, type, currency) VALUES ($1, 'asset', 'EUR') RETURNING id`,
        [`test:${randomUUID()}`],
      );
      const { rows: entry } = await client.query<{ id: string }>(
        `INSERT INTO journal_entries (description) VALUES ('broken') RETURNING id`,
      );
      await client.query('INSERT INTO postings (journal_entry_id, ledger_account_id, amount) VALUES ($1, $2, 100)', [
        entry[0]!.id,
        account[0]!.id,
      ]);
      await expect(client.query('COMMIT')).rejects.toThrow(/unbalanced/);
    } finally {
      client.release();
    }
  });

  it('does not allow editing or deleting posted entries', async () => {
    const { journalEntryId } = await capturedPurchase();
    await expect(
      ctx.pool.query('UPDATE postings SET amount = amount + 1 WHERE journal_entry_id = $1', [journalEntryId]),
    ).rejects.toThrow(/append-only/);
    await expect(ctx.pool.query('DELETE FROM journal_entries WHERE id = $1', [journalEntryId])).rejects.toThrow(
      /append-only/,
    );
  });
});
