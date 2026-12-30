import type { DbClient } from '../db/pool.js';
import { conflict, notFound, unprocessable } from '../errors.js';
import { codes, ensureLedgerAccount, postJournalEntry, transfer } from '../ledger/ledger.js';
import { getAccount, getCreditSnapshot } from './accounts.js';
import { decideAuthorization } from './credit.js';

export interface AuthorizationRow {
  id: string;
  card_id: string;
  account_id: string;
  merchant_name: string;
  amount: number;
  captured_amount: number;
  refunded_amount: number;
  status: 'approved' | 'declined' | 'captured' | 'voided';
  decline_reason: string | null;
  created_at: Date;
  updated_at: Date;
}

async function lockAuthorization(client: DbClient, id: string): Promise<AuthorizationRow> {
  const { rows } = await client.query<AuthorizationRow>('SELECT * FROM authorizations WHERE id = $1 FOR UPDATE', [id]);
  if (!rows[0]) throw notFound('Authorization');
  return rows[0];
}

export async function authorize(
  client: DbClient,
  input: { cardToken: string; amount: number; currency: string; merchantName: string },
): Promise<AuthorizationRow> {
  const { rows: cards } = await client.query<{ id: string; account_id: string; status: 'active' | 'blocked' }>(
    'SELECT id, account_id, status FROM cards WHERE token = $1',
    [input.cardToken],
  );
  const card = cards[0];
  if (!card) throw notFound('Card');

  const account = await getAccount(client, card.account_id, true);
  const credit = await getCreditSnapshot(client, account);

  const decision =
    input.currency !== account.currency
      ? ({ approved: false, reason: 'currency_mismatch' } as const)
      : decideAuthorization({ cardStatus: card.status, amount: input.amount, credit });

  const { rows } = await client.query<AuthorizationRow>(
    `INSERT INTO authorizations (card_id, account_id, merchant_name, amount, status, decline_reason)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [
      card.id,
      account.id,
      input.merchantName,
      input.amount,
      decision.approved ? 'approved' : 'declined',
      decision.approved ? null : decision.reason,
    ],
  );
  return rows[0]!;
}

export async function capture(client: DbClient, authorizationId: string, amount?: number) {
  const auth = await lockAuthorization(client, authorizationId);
  if (auth.status !== 'approved') {
    throw conflict('invalid_state', `Cannot capture an authorization in status '${auth.status}'`);
  }
  const captureAmount = amount ?? auth.amount;
  if (captureAmount > auth.amount) {
    throw unprocessable('amount_exceeds_authorization', 'Capture amount is greater than the authorized amount');
  }

  const account = await getAccount(client, auth.account_id);
  const receivableId = await ensureLedgerAccount(client, codes.receivable(account.id), 'asset', account.currency);
  const payableId = await ensureLedgerAccount(client, codes.merchantPayable(account.currency), 'liability', account.currency);

  const journalEntryId = await postJournalEntry(client, {
    description: `Capture at ${auth.merchant_name}`,
    referenceType: 'authorization',
    referenceId: auth.id,
    postings: transfer(receivableId, payableId, captureAmount),
  });

  const { rows } = await client.query<AuthorizationRow>(
    `UPDATE authorizations SET status = 'captured', captured_amount = $2, updated_at = now()
     WHERE id = $1 RETURNING *`,
    [auth.id, captureAmount],
  );
  return { authorization: rows[0]!, journalEntryId };
}

export async function voidAuthorization(client: DbClient, authorizationId: string) {
  const auth = await lockAuthorization(client, authorizationId);
  if (auth.status !== 'approved') {
    throw conflict('invalid_state', `Cannot void an authorization in status '${auth.status}'`);
  }
  const { rows } = await client.query<AuthorizationRow>(
    `UPDATE authorizations SET status = 'voided', updated_at = now() WHERE id = $1 RETURNING *`,
    [auth.id],
  );
  return rows[0]!;
}

export async function refund(client: DbClient, authorizationId: string, amount: number) {
  const auth = await lockAuthorization(client, authorizationId);
  if (auth.status !== 'captured') {
    throw conflict('invalid_state', `Cannot refund an authorization in status '${auth.status}'`);
  }
  if (auth.refunded_amount + amount > auth.captured_amount) {
    throw unprocessable('amount_exceeds_captured', 'Total refunds would exceed the captured amount');
  }

  const account = await getAccount(client, auth.account_id);
  const receivableId = await ensureLedgerAccount(client, codes.receivable(account.id), 'asset', account.currency);
  const payableId = await ensureLedgerAccount(client, codes.merchantPayable(account.currency), 'liability', account.currency);

  const journalEntryId = await postJournalEntry(client, {
    description: `Refund from ${auth.merchant_name}`,
    referenceType: 'authorization',
    referenceId: auth.id,
    postings: transfer(payableId, receivableId, amount),
  });

  const { rows } = await client.query<AuthorizationRow>(
    `UPDATE authorizations SET refunded_amount = refunded_amount + $2, updated_at = now()
     WHERE id = $1 RETURNING *`,
    [auth.id, amount],
  );
  return { authorization: rows[0]!, journalEntryId };
}
