import { withTransaction } from "../utils/transaction";
import { pool } from "../config/db";
import {
    getWalletForUpdate,
    getWalletByUserId,
    getTreasuryWalletForUpdate
} from "../repositories/wallet.repository";
import { insertLedgerEntry, getWalletBalance } from "../repositories/ledger.repository";
import {
    findIdempotencyKeyForUpdate,
    saveIdempotencyKey
} from "../repositories/idempotency.repository";
import { IdempotencyContext } from "../types";

/**
 * Resolve idempotency inside the transaction.
 *
 * Flow:
 *  1. Acquire a row-level lock on (user_id, idempotency_key) — prevents TOCTOU.
 *  2. If a record exists:
 *     a. Hash mismatch  → 409 Conflict (same key, different payload = caller bug)
 *     b. Hash matches   → return cached response (safe replay, no side-effects)
 *  3. No record → return null (caller proceeds with business logic)
 *
 * Why 409 and not 422?
 *   RFC 7807 / Stripe / Adyen all use 409 to signal that a previously used
 *   idempotency key has been reused with a conflicting request body.
 *   422 signals "well-formed but semantically wrong input" — that's not the
 *   case here; the *key* is the problem, not the payload shape.
 */
async function resolveIdempotency(
    client: any,
    idempotency: IdempotencyContext
): Promise<Record<string, unknown> | null> {
    const existing = await findIdempotencyKeyForUpdate(
        client,
        idempotency.userId,
        idempotency.key
    );

    if (existing) {
        if (existing.request_hash !== idempotency.requestHash) {
            throw Object.assign(
                new Error("Idempotency-Key reused with a different request body"),
                { status: 409 }
            );
        }
        // Same key + same hash → safe replay
        return existing.response;
    }

    return null;
}

// ─── Top-up ──────────────────────────────────────────────────────────────────

export const topup = async (
    userId: string,
    assetId: number,
    amount: number,
    idempotency: IdempotencyContext
) => {
    return withTransaction(async (client) => {
        const cached = await resolveIdempotency(client, idempotency);
        if (cached) return cached;

        const [userWallet, treasury] = await Promise.all([
            getWalletForUpdate(client, userId),
            getTreasuryWalletForUpdate(client)
        ]);

        if (!userWallet) {
            throw Object.assign(new Error("Wallet not found for user"), { status: 404 });
        }

        // Double-entry: debit Treasury, credit user
        await insertLedgerEntry(client, treasury.id, userWallet.id, assetId, -amount, "TREASURY_DEBIT");
        await insertLedgerEntry(client, userWallet.id, treasury.id, assetId, amount, "TOPUP");

        const response = { message: "Topup successful", userId, assetId, amount };
        await saveIdempotencyKey(client, idempotency.userId, idempotency.key, idempotency.requestHash, response);
        return response;
    });
};

// ─── Bonus ───────────────────────────────────────────────────────────────────

export const bonus = async (
    userId: string,
    assetId: number,
    amount: number,
    idempotency: IdempotencyContext
) => {
    return withTransaction(async (client) => {
        const cached = await resolveIdempotency(client, idempotency);
        if (cached) return cached;

        const [userWallet, treasury] = await Promise.all([
            getWalletForUpdate(client, userId),
            getTreasuryWalletForUpdate(client)
        ]);

        if (!userWallet) {
            throw Object.assign(new Error("Wallet not found for user"), { status: 404 });
        }

        // Double-entry: debit Treasury, credit user
        await insertLedgerEntry(client, treasury.id, userWallet.id, assetId, -amount, "TREASURY_DEBIT");
        await insertLedgerEntry(client, userWallet.id, treasury.id, assetId, amount, "BONUS");

        const response = { message: "Bonus applied successfully", userId, assetId, amount };
        await saveIdempotencyKey(client, idempotency.userId, idempotency.key, idempotency.requestHash, response);
        return response;
    });
};

// ─── Spend ───────────────────────────────────────────────────────────────────

export const spend = async (
    userId: string,
    assetId: number,
    amount: number,
    idempotency: IdempotencyContext
) => {
    return withTransaction(async (client) => {
        const cached = await resolveIdempotency(client, idempotency);
        if (cached) return cached;

        const [userWallet, treasury] = await Promise.all([
            getWalletForUpdate(client, userId),
            getTreasuryWalletForUpdate(client)
        ]);

        if (!userWallet) {
            throw Object.assign(new Error("Wallet not found for user"), { status: 404 });
        }

        const balance = await getWalletBalance(client, userWallet.id, assetId);

        if (balance < amount) {
            throw Object.assign(
                new Error(`Insufficient balance. Available: ${balance}, Requested: ${amount}`),
                { status: 400 }
            );
        }

        // Double-entry: debit user, credit Treasury
        await insertLedgerEntry(client, userWallet.id, treasury.id, assetId, -amount, "SPEND");
        await insertLedgerEntry(client, treasury.id, userWallet.id, assetId, amount, "TREASURY_CREDIT");

        const response = { message: "Spend successful", userId, assetId, amount };
        await saveIdempotencyKey(client, idempotency.userId, idempotency.key, idempotency.requestHash, response);
        return response;
    });
};

// ─── Balance ─────────────────────────────────────────────────────────────────

export const getBalance = async (userId: string, assetId: number) => {
    const walletResult = await pool.query<{ id: string }>(
        `SELECT id FROM wallets WHERE user_id = $1`,
        [userId]
    );

    const wallet = walletResult.rows[0];
    if (!wallet) {
        throw Object.assign(new Error("Wallet not found for user"), { status: 404 });
    }

    const balanceResult = await pool.query<{ balance: string }>(
        `SELECT COALESCE(SUM(amount), 0) AS balance
         FROM ledger_entries
         WHERE wallet_id = $1 AND asset_id = $2`,
        [wallet.id, assetId]
    );

    return {
        userId,
        assetId,
        balance: Number(balanceResult.rows[0].balance)
    };
};
