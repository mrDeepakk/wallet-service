export interface AssetType {
    id: number;
    name: string;
    description: string;
}

export interface User {
    id: string;
    name: string;
}

export interface Wallet {
    id: string;
    user_id: string;
}

export interface LedgerEntry {
    id: string;
    wallet_id: string;
    counterpart_wallet_id: string | null;
    asset_id: number;
    amount: number;
    type: "TOPUP" | "BONUS" | "SPEND" | "TREASURY_DEBIT" | "TREASURY_CREDIT";
    reference_id: string | null;
    created_at: Date;
}

export interface IdempotencyKey {
    id: string;
    user_id: string;
    idempotency_key: string;
    request_hash: string;
    response: Record<string, unknown>;
    status: string;
    created_at: Date;
    expires_at: Date;
}

/**
 * Attached to req.idempotency by the idempotency middleware.
 * Both userId and key are required to scope uniqueness per user.
 */
export interface IdempotencyContext {
    userId: string;
    key: string;
    requestHash: string;
}
