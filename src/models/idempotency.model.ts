export interface IdempotencyRecord {
    id: string;
    user_id: string;
    idempotency_key: string;
    request_hash: string;
    response: any;
    status: string;
    created_at?: Date;
    expires_at?: Date;
}
