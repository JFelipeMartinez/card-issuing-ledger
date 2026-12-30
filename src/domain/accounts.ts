import { randomBytes, randomInt } from 'node:crypto';
import type { DbClient } from '../db/pool.js';
import { notFound } from '../errors.js';
import { codes, ensureLedgerAccount, getBalance, postJournalEntry, transfer } from '../ledger/ledger.js';
import { availableCredit } from './credit.js';

export interface AccountRow {
  id: string;
  holder_name: string;
  currency: string;
  credit_limit: number;
  created_at: Date;
}

export async function createAccount(
  client: DbClient,
  input: { holderName: string; currency: string; creditLimit: number },
): Promise<AccountRow> {
  const { rows } = await client.query<AccountRow>(
    `INSERT INTO accounts (holder_name, currency, credit_limit) VALUES ($1, $2, $3) RETURNING *`,
    [input.holderName, input.currency, input.creditLimit],
  );
  const account = rows[0]!;
  await ensureLedgerAccount(client, codes.receivable(account.id), 'asset', account.currency);
  return account;
}

export async function getAccount(client: Pick<DbClient, 'query'>, accountId: string, lock = false): Promise<AccountRow> {
  const { rows } = await client.query<AccountRow>(
    `SELECT * FROM accounts WHERE id = $1 ${lock ? 'FOR UPDATE' : ''}`,
    [accountId],
  );
  if (!rows[0]) throw notFound('Account');
  return rows[0];
}

export async function getCreditSnapshot(client: Pick<DbClient, 'query'>, account: AccountRow) {
  const { rows: ledgerRows } = await client.query<{ id: string }>(
    'SELECT id FROM ledger_accounts WHERE code = $1',
    [codes.receivable(account.id)],
  );
  const outstandingBalance = ledgerRows[0] ? await getBalance(client, ledgerRows[0].id) : 0;

  const { rows: holdRows } = await client.query<{ holds: number }>(
    `SELECT COALESCE(SUM(amount), 0)::bigint AS holds
     FROM authorizations WHERE account_id = $1 AND status = 'approved'`,
    [account.id],
  );

  const snapshot = {
    creditLimit: account.credit_limit,
    outstandingBalance,
    openHolds: holdRows[0]!.holds,
  };
  return { ...snapshot, availableCredit: availableCredit(snapshot) };
}

export async function issueCard(client: DbClient, accountId: string) {
  await getAccount(client, accountId);
  const token = `tok_${randomBytes(16).toString('hex')}`;
  const last4 = String(randomInt(0, 10_000)).padStart(4, '0');
  const { rows } = await client.query(
    `INSERT INTO cards (account_id, token, last4) VALUES ($1, $2, $3)
     RETURNING id, account_id, token, last4, status, created_at`,
    [accountId, token, last4],
  );
  return rows[0];
}

export async function setCardStatus(client: DbClient, cardId: string, status: 'active' | 'blocked') {
  const { rows } = await client.query(
    `UPDATE cards SET status = $2 WHERE id = $1 RETURNING id, account_id, last4, status`,
    [cardId, status],
  );
  if (!rows[0]) throw notFound('Card');
  return rows[0];
}

export async function recordPayment(client: DbClient, accountId: string, amount: number) {
  const account = await getAccount(client, accountId, true);
  const receivableId = await ensureLedgerAccount(client, codes.receivable(account.id), 'asset', account.currency);
  const cashId = await ensureLedgerAccount(client, codes.cash(account.currency), 'asset', account.currency);
  const journalEntryId = await postJournalEntry(client, {
    description: 'Cardholder payment',
    referenceType: 'account',
    referenceId: account.id,
    postings: transfer(cashId, receivableId, amount),
  });
  return { journalEntryId, ...(await getCreditSnapshot(client, account)) };
}

export async function getStatement(client: Pick<DbClient, 'query'>, accountId: string) {
  const account = await getAccount(client, accountId);
  const { rows } = await client.query(
    `SELECT je.id AS journal_entry_id, je.description, je.reference_type, je.reference_id,
            p.amount, je.created_at
     FROM postings p
     JOIN journal_entries je ON je.id = p.journal_entry_id
     JOIN ledger_accounts la ON la.id = p.ledger_account_id
     WHERE la.code = $1
     ORDER BY p.id`,
    [codes.receivable(account.id)],
  );
  return { accountId: account.id, currency: account.currency, entries: rows };
}
