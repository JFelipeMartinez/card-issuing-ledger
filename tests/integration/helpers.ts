import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type pg from 'pg';
import request from 'supertest';
import { afterAll, beforeAll } from 'vitest';
import { AppModule } from '../../src/app.module.js';
import { PG_POOL } from '../../src/db/db.module.js';

export function useTestApp() {
  const ctx = {} as { app: INestApplication; pool: pg.Pool };

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    ctx.app = module.createNestApplication();
    ctx.pool = ctx.app.get(PG_POOL);
    await ctx.app.listen(0); // any free port
  });

  afterAll(async () => {
    await ctx.app.close(); // also closes the pool
  });

  function http() {
    return request(ctx.app.getHttpServer());
  }

  function post(url: string, payload?: object, key: string = randomUUID()) {
    return http().post(url).set('idempotency-key', key).send(payload);
  }

  async function setupCard(creditLimit = 100_000) {
    const account = (await post('/accounts', { holderName: 'Ada Lovelace', currency: 'EUR', creditLimit })).body;
    const card = (await post(`/accounts/${account.id}/cards`)).body;
    return { account, card };
  }

  function authorizeRequest(cardToken: string, amount: number, key?: string) {
    return post('/authorizations', { cardToken, amount, currency: 'EUR', merchantName: 'Coffee Shop' }, key);
  }

  async function getAccount(id: string) {
    return (await http().get(`/accounts/${id}`)).body;
  }

  return { ctx, http, post, setupCard, authorizeRequest, getAccount };
}
