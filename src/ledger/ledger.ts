import type { DbClient } from '../db/pool.js';

export type LedgerAccountType = 'asset' | 'liability' | 'revenue' | 'expense';

export interface PostingInput {
  ledgerAccountId: string;
  amount: number;
}

export interface JournalEntryInput {
  description: string;
  referenceType?: string;
  referenceId?: string;
  postings: PostingInput[];
}

export function assertBalanced(postings: PostingInput[]): void {
  if (postings.length < 2) {
    throw new Error('A journal entry needs at least two postings');
  }
  let sum = 0;
  for (const posting of postings) {
    if (!Number.isSafeInteger(posting.amount) || posting.amount === 0) {
      throw new Error(`Invalid posting amount: ${posting.amount}`);
    }
    sum += posting.amount;
  }
  if (sum !== 0) {
    throw new Error(`Journal entry is unbalanced (sum = ${sum})`);
  }
}

export function transfer(debitAccountId: string, creditAccountId: string, amount: number): PostingInput[] {
  return [
    { ledgerAccountId: debitAccountId, amount },
    { ledgerAccountId: creditAccountId, amount: -amount },
  ];
}

export async function ensureLedgerAccount(
  client: DbClient,
  code: string,
  type: LedgerAccountType,
  currency: string,
): Promise<string> {
  const { rows } = await client.query<{ id: string }>(
    `INSERT INTO ledger_accounts (code, type, currency)
     VALUES ($1, $2, $3)
     ON CONFLICT (code) DO UPDATE SET code = EXCLUDED.code
     RETURNING id`,
    [code, type, currency],
  );
  return rows[0]!.id;
}

export async function postJournalEntry(client: DbClient, entry: JournalEntryInput): Promise<string> {
  assertBalanced(entry.postings);

  const { rows } = await client.query<{ id: string }>(
    `INSERT INTO journal_entries (description, reference_type, reference_id)
     VALUES ($1, $2, $3) RETURNING id`,
    [entry.description, entry.referenceType ?? null, entry.referenceId ?? null],
  );
  const entryId = rows[0]!.id;

  for (const posting of entry.postings) {
    await client.query(
      `INSERT INTO postings (journal_entry_id, ledger_account_id, amount) VALUES ($1, $2, $3)`,
      [entryId, posting.ledgerAccountId, posting.amount],
    );
  }
  return entryId;
}

export async function getBalance(client: Pick<DbClient, 'query'>, ledgerAccountId: string): Promise<number> {
  const { rows } = await client.query<{ balance: number }>(
    `SELECT COALESCE(SUM(amount), 0)::bigint AS balance FROM postings WHERE ledger_account_id = $1`,
    [ledgerAccountId],
  );
  return rows[0]!.balance;
}

export const codes = {
  receivable: (accountId: string) => `receivable:${accountId}`,
  merchantPayable: (currency: string) => `merchant_payable:${currency}`,
  cash: (currency: string) => `cash:${currency}`,
};
