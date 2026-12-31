import { Inject, Injectable } from '@nestjs/common';
import type pg from 'pg';
import { PG_POOL } from '../db/db.module.js';
import { withTransaction } from '../db/pool.js';
import { authorize, capture, refund, voidAuthorization } from '../domain/authorizations.js';
import { withIdempotency } from '../http/idempotency.js';
import type { AuthorizeBody, CaptureBody, RefundBody } from './authorizations.schemas.js';

@Injectable()
export class AuthorizationsService {
  constructor(@Inject(PG_POOL) private readonly pool: pg.Pool) {}

  authorize(input: AuthorizeBody, key: string | undefined) {
    return withIdempotency(this.pool, { scope: 'authorization', key, requestBody: input }, async (client) => ({
      statusCode: 201,
      body: await authorize(client, input),
    }));
  }

  capture(authorizationId: string, input: CaptureBody, key: string | undefined) {
    return withIdempotency(this.pool, { scope: `capture:${authorizationId}`, key, requestBody: input }, async (client) => ({
      statusCode: 200,
      body: await capture(client, authorizationId, input.amount),
    }));
  }

  void(authorizationId: string) {
    return withTransaction(this.pool, (client) => voidAuthorization(client, authorizationId));
  }

  refund(authorizationId: string, input: RefundBody, key: string | undefined) {
    return withIdempotency(this.pool, { scope: `refund:${authorizationId}`, key, requestBody: input }, async (client) => ({
      statusCode: 201,
      body: await refund(client, authorizationId, input.amount),
    }));
  }
}
