import { Inject, Injectable } from '@nestjs/common';
import type pg from 'pg';
import { PG_POOL } from '../db/db.module.js';
import { withTransaction } from '../db/pool.js';
import {
  createAccount,
  getAccount,
  getCreditSnapshot,
  getStatement,
  issueCard,
  recordPayment,
  setCardStatus,
} from '../domain/accounts.js';
import { withIdempotency } from '../http/idempotency.js';
import type { CardStatusBody, CreateAccountBody, PaymentBody } from './accounts.schemas.js';

@Injectable()
export class AccountsService {
  constructor(@Inject(PG_POOL) private readonly pool: pg.Pool) {}

  create(input: CreateAccountBody) {
    return withTransaction(this.pool, (client) => createAccount(client, input));
  }

  async get(accountId: string) {
    const account = await getAccount(this.pool, accountId);
    const credit = await getCreditSnapshot(this.pool, account);
    return { ...account, ...credit };
  }

  statement(accountId: string) {
    return getStatement(this.pool, accountId);
  }

  pay(accountId: string, input: PaymentBody, key: string | undefined) {
    return withIdempotency(this.pool, { scope: `payment:${accountId}`, key, requestBody: input }, async (client) => ({
      statusCode: 201,
      body: await recordPayment(client, accountId, input.amount),
    }));
  }

  issueCard(accountId: string) {
    return withTransaction(this.pool, (client) => issueCard(client, accountId));
  }

  setCardStatus(cardId: string, status: CardStatusBody['status']) {
    return withTransaction(this.pool, (client) => setCardStatus(client, cardId, status));
  }
}
