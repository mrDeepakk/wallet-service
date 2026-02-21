export type LedgerType = "TOPUP" | "BONUS" | "SPEND";

export interface LedgerEntry {
    id: string;
    wallet_id: string;
    amount: number;
    type: LedgerType;
    reference_id?: string;
    created_at?: Date;
}
