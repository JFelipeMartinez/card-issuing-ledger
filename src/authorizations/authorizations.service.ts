import { Inject, Injectable } from '@nestjs/common';
import type pg from 'pg';
import { PG_POOL } from '../db/db.module.js';
import { withTransaction } from '../db/pool.js';
import { authorize, capture, refund, voidAuthorization } from '../domain/authorizations.js';
import type { AuthorizeBody, CaptureBody, RefundBody } from './authorizations.schemas.js';

@Injectable()
export class AuthorizationsService {
  constructor(@Inject(PG_POOL) private readonly pool: pg.Pool) {}

  authorize(input: AuthorizeBody) {
    return withTransaction(this.pool, (client) => authorize(client, input));
  }

  capture(authorizationId: string, input: CaptureBody) {
    return withTransaction(this.pool, (client) => capture(client, authorizationId, input.amount));
  }

  void(authorizationId: string) {
    return withTransaction(this.pool, (client) => voidAuthorization(client, authorizationId));
  }

  refund(authorizationId: string, input: RefundBody) {
    return withTransaction(this.pool, (client) => refund(client, authorizationId, input.amount));
  }
}
