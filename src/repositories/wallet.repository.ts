import { PoolClient } from "pg";
import { Wallet } from "../types";

/**
 * Lock the wallet row for the given user for the duration of the transaction.
 * Used for all write operations (topup, bonus, spend).
 */
export const getWalletForUpdate = async (
    client: PoolClient,
    userId: string
): Promise<Wallet | undefined> => {
    const result = await client.query<Wallet>(
        `SELECT id, user_id FROM wallets WHERE user_id = $1 FOR UPDATE`,
        [userId]
    );
    return result.rows[0];
};

/**
 * Read-only wallet lookup (no lock). Used for balance queries.
 */
export const getWalletByUserId = async (
    client: PoolClient,
    userId: string
): Promise<Wallet | undefined> => {
    const result = await client.query<Wallet>(
        `SELECT id, user_id FROM wallets WHERE user_id = $1`,
        [userId]
    );
    return result.rows[0];
};

/**
 * Fetch the Treasury system wallet (locked for write operations).
 */
export const getTreasuryWalletForUpdate = async (
    client: PoolClient
): Promise<Wallet> => {
    const result = await client.query<Wallet>(
        `SELECT id, user_id FROM wallets
         WHERE user_id = '00000000-0000-0000-0000-000000000000'
         FOR UPDATE`
    );
    if (!result.rows[0]) {
        throw new Error("Treasury wallet not found — run seed.sql first");
    }
    return result.rows[0];
};
