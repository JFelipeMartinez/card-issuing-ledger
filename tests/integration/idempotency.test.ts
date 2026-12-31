import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { useTestApp } from './helpers.js';

const { http, setupCard, authorizeRequest, getAccount } = useTestApp();

describe('idempotency', () => {
  it('requires an Idempotency-Key on endpoints that move money', async () => {
    const { card } = await setupCard();
    const response = await http()
      .post('/authorizations')
      .send({ cardToken: card.token, amount: 100, currency: 'EUR', merchantName: 'Coffee Shop' });
    expect(response.status).toBe(400);
  });

  it('returns the same authorization when a request is retried', async () => {
    const { account, card } = await setupCard(100_000);
    const key = randomUUID();
    const first = (await authorizeRequest(card.token, 10_000, key)).body;
    const retry = (await authorizeRequest(card.token, 10_000, key)).body;
    expect(retry.id).toBe(first.id);
    expect((await getAccount(account.id)).openHolds).toBe(10_000);
  });

  it('rejects a reused key with a different payload', async () => {
    const { card } = await setupCard();
    const key = randomUUID();
    await authorizeRequest(card.token, 10_000, key);
    const response = await authorizeRequest(card.token, 20_000, key);
    expect(response.status).toBe(422);
  });

  it('applies concurrent identical requests only once', async () => {
    const { account, card } = await setupCard(100_000);
    const key = randomUUID();
    const responses = await Promise.all(Array.from({ length: 5 }, () => authorizeRequest(card.token, 10_000, key)));
    const ids = new Set(responses.map((r) => r.body.id));
    expect(ids.size).toBe(1);
    expect((await getAccount(account.id)).openHolds).toBe(10_000);
  });
});
