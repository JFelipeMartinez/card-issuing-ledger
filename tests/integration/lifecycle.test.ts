import { describe, expect, it } from 'vitest';
import { useTestApp } from './helpers.js';

const { http, post, setupCard, authorizeRequest, getAccount } = useTestApp();

describe('card lifecycle', () => {
  it('authorizes, captures, refunds and accepts a payment', async () => {
    const { account, card } = await setupCard(100_000);

    const auth = (await authorizeRequest(card.token, 30_000)).body;
    expect(auth.status).toBe('approved');

    const captured = await post(`/authorizations/${auth.id}/capture`, { amount: 25_000 });
    expect(captured.status).toBe(200);
    let state = await getAccount(account.id);
    expect(state.outstandingBalance).toBe(25_000);
    expect(state.openHolds).toBe(0);
    expect(state.availableCredit).toBe(75_000);

    await post(`/authorizations/${auth.id}/refunds`, { amount: 5_000 });
    expect((await getAccount(account.id)).outstandingBalance).toBe(20_000);

    await post(`/accounts/${account.id}/payments`, { amount: 20_000 });
    state = await getAccount(account.id);
    expect(state.outstandingBalance).toBe(0);
    expect(state.availableCredit).toBe(100_000);

    const statement = (await http().get(`/accounts/${account.id}/statement`)).body;
    expect(statement.entries.map((e: { amount: number }) => e.amount)).toEqual([25_000, -5_000, -20_000]);
  });

  it('refuses to capture more than was authorized', async () => {
    const { card } = await setupCard();
    const auth = (await authorizeRequest(card.token, 1_000)).body;
    const response = await post(`/authorizations/${auth.id}/capture`, { amount: 1_001 });
    expect(response.status).toBe(422);
  });

  it('refuses to capture twice', async () => {
    const { card } = await setupCard();
    const auth = (await authorizeRequest(card.token, 1_000)).body;
    await post(`/authorizations/${auth.id}/capture`);
    const response = await post(`/authorizations/${auth.id}/capture`);
    expect(response.status).toBe(409);
  });

  it('refuses to refund more than was captured', async () => {
    const { card } = await setupCard();
    const auth = (await authorizeRequest(card.token, 1_000)).body;
    await post(`/authorizations/${auth.id}/capture`);
    const response = await post(`/authorizations/${auth.id}/refunds`, { amount: 1_001 });
    expect(response.status).toBe(422);
  });
});
