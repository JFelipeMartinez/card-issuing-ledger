import type { DbClient } from '../db/pool.js';
import { conflict, notFound } from '../errors.js';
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
