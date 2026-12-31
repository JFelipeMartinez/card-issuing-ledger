import { createHash } from 'node:crypto';
import type pg from 'pg';
import { type DbClient, withTransaction } from '../db/pool.js';
import { AppError } from '../errors.js';

export interface StoredResponse {
  statusCode: number;
  body: unknown;
}

function hashRequest(body: unknown): string {
  return createHash('sha256').update(JSON.stringify(body ?? null)).digest('hex');
}

async function findStored(pool: pg.Pool, scope: string, key: string) {
  const { rows } = await pool.query<{ request_hash: string; status_code: number; response_body: unknown }>(
    'SELECT request_hash, status_code, response_body FROM idempotency_keys WHERE scope = $1 AND key = $2',
    [scope, key],
  );
  return rows[0];
}

export async function withIdempotency(
  pool: pg.Pool,
  options: { scope: string; key: string | undefined; requestBody: unknown },
  handler: (client: DbClient) => Promise<StoredResponse>,
): Promise<StoredResponse> {
  const { scope, key, requestBody } = options;
  if (!key) {
    throw new AppError(400, 'idempotency_key_required', 'The Idempotency-Key header is required');
  }
  const requestHash = hashRequest(requestBody);

  const replay = (stored: NonNullable<Awaited<ReturnType<typeof findStored>>>): StoredResponse => {
    if (stored.request_hash !== requestHash) {
      throw new AppError(422, 'idempotency_key_reused', 'This Idempotency-Key was used with a different request');
    }
    return { statusCode: stored.status_code, body: stored.response_body };
  };

  const existing = await findStored(pool, scope, key);
  if (existing) return replay(existing);

  try {
    return await withTransaction(pool, async (client) => {
      const response = await handler(client);
      await client.query(
        `INSERT INTO idempotency_keys (scope, key, request_hash, status_code, response_body)
         VALUES ($1, $2, $3, $4, $5)`,
        [scope, key, requestHash, response.statusCode, JSON.stringify(response.body)],
      );
      return response;
    });
  } catch (error) {
    if ((error as { code?: string }).code === '23505') {
      const stored = await findStored(pool, scope, key);
      if (stored) return replay(stored);
    }
    throw error;
  }
}
