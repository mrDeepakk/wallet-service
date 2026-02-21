import { PoolClient } from "pg";
import { LedgerEntry } from "../types";

/**
 * Insert a single ledger entry.
 */
export const insertLedgerEntry = async (
    client: PoolClient,
    walletId: string,
    counterpartWalletId: string | null,
    assetId: number,
    amount: number,
    type: LedgerEntry["type"],
    referenceId?: string
): Promise<void> => {
    await client.query(
        `INSERT INTO ledger_entries
         (wallet_id, counterpart_wallet_id, asset_id, amount, type, reference_id)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [walletId, counterpartWalletId, assetId, amount, type, referenceId ?? null]
    );
};

/**
 * Calculate the current balance for a wallet and asset.
 * Must be called inside a transaction when used for spend checks.
 */
export const getWalletBalance = async (
    client: PoolClient,
    walletId: string,
    assetId: number
): Promise<number> => {
    const result = await client.query<{ balance: string }>(
        `SELECT COALESCE(SUM(amount), 0) AS balance
         FROM ledger_entries
         WHERE wallet_id = $1 AND asset_id = $2`,
        [walletId, assetId]
    );
    return Number(result.rows[0].balance);
};
