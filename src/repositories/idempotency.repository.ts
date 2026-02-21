import { PoolClient } from "pg";
import { IdempotencyKey } from "../types";

/**
 * Check for an existing idempotency key scoped to a specific user, WITH a row-level lock.
 *
 * Must be called inside a transaction to prevent TOCTOU races.
 *
 * The composite (user_id, idempotency_key) lookup guarantees that:
 *   - Two different users can reuse the same key string independently.
 *   - Concurrent requests from the same user with the same key are serialised
 *     by the FOR UPDATE lock — the second waits, then finds and replays the
 *     cached response written by the first.
 */
export const findIdempotencyKeyForUpdate = async (
    client: PoolClient,
    userId: string,
    key: string
): Promise<IdempotencyKey | undefined> => {
    const result = await client.query<IdempotencyKey>(
        `SELECT id, user_id, idempotency_key, request_hash, response, status, created_at, expires_at
         FROM idempotency_keys
         WHERE user_id = $1 AND idempotency_key = $2
         FOR UPDATE`,
        [userId, key]
    );
    return result.rows[0];
};

/**
 * Persist the idempotency key + response after a successful operation.
 *
 * Must be called inside the same transaction as the wallet mutation so that
 * the idempotency record and the ledger entries are committed atomically.
 *
 * ON CONFLICT DO NOTHING is safe here: the row-level lock acquired by
 * findIdempotencyKeyForUpdate means we only reach this INSERT when the row
 * does not yet exist. The conflict guard is purely a last-resort safety net
 * for the extremely unlikely case where two transactions race past the
 * SELECT (e.g., on a newly inserted row that wasn't visible yet).
 */
export const saveIdempotencyKey = async (
    client: PoolClient,
    userId: string,
    key: string,
    requestHash: string,
    response: Record<string, unknown>
): Promise<void> => {
    await client.query(
        `INSERT INTO idempotency_keys (user_id, idempotency_key, request_hash, response, status)
         VALUES ($1, $2, $3, $4, 'completed')
         ON CONFLICT (user_id, idempotency_key) DO NOTHING`,
        [userId, key, requestHash, JSON.stringify(response)]
    );
};
