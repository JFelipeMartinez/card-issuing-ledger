import { describe, expect, it } from 'vitest';
import { useTestApp } from './helpers.js';

const { http, post, setupCard, authorizeRequest, getAccount } = useTestApp();

describe('authorizations', () => {
  it('approves a purchase and places a hold', async () => {
    const { account, card } = await setupCard(100_000);
    const auth = (await authorizeRequest(card.token, 30_000)).body;
    expect(auth.status).toBe('approved');

    const state = await getAccount(account.id);
    expect(state.openHolds).toBe(30_000);
    expect(state.availableCredit).toBe(70_000);
  });

  it('declines a purchase above the available credit', async () => {
    const { card } = await setupCard(10_000);
    const auth = (await authorizeRequest(card.token, 10_001)).body;
    expect(auth.status).toBe('declined');
    expect(auth.declineReason).toBe('insufficient_credit');
  });

  it('declines purchases on a blocked card', async () => {
    const { card } = await setupCard();
    await http().patch(`/cards/${card.id}`).send({ status: 'blocked' });
    const auth = (await authorizeRequest(card.token, 100)).body;
    expect(auth.declineReason).toBe('card_blocked');
  });

  it('releases the hold when an authorization is voided', async () => {
    const { account, card } = await setupCard(50_000);
    const auth = (await authorizeRequest(card.token, 40_000)).body;
    await post(`/authorizations/${auth.id}/void`);
    expect((await getAccount(account.id)).availableCredit).toBe(50_000);
  });

  it('never approves more than the credit limit under parallel load', async () => {
    const { account, card } = await setupCard(100_000);
    const responses = await Promise.all(Array.from({ length: 10 }, () => authorizeRequest(card.token, 20_000)));
    const approved = responses.filter((r) => r.body.status === 'approved');
    expect(approved).toHaveLength(5);
    expect((await getAccount(account.id)).availableCredit).toBe(0);
  });
});
