import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { useTestApp } from './helpers.js';

const { http, post, setupCard, getAccount } = useTestApp();

describe('accounts and cards', () => {
  it('creates an account with its full limit available', async () => {
    const response = await post('/accounts', { holderName: 'Ada Lovelace', currency: 'EUR', creditLimit: 50_000 });
    expect(response.status).toBe(201);

    const account = await getAccount(response.body.id);
    expect(account).toMatchObject({ holderName: 'Ada Lovelace', creditLimit: 50_000, outstandingBalance: 0, availableCredit: 50_000 });
  });

  it('issues a tokenized card without storing a card number', async () => {
    const { card } = await setupCard();
    expect(card.token).toMatch(/^tok_[0-9a-f]{32}$/);
    expect(card.last4).toMatch(/^\d{4}$/);
    expect(card.status).toBe('active');
  });

  it('blocks a card', async () => {
    const { card } = await setupCard();
    const response = await http().patch(`/cards/${card.id}`).send({ status: 'blocked' });
    expect(response.body.status).toBe('blocked');
  });

  it('returns 404 for an unknown account', async () => {
    const response = await http().get(`/accounts/${randomUUID()}`);
    expect(response.status).toBe(404);
  });

  it('rejects invalid input', async () => {
    const response = await post('/accounts', { holderName: '', currency: 'euro', creditLimit: -1 });
    expect(response.status).toBe(400);
    expect(response.body.error).toBe('validation_error');
  });
});
