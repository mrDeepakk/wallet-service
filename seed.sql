-- ============================================================
-- Wallet Service — Full Schema (idempotent, run any time)
-- ============================================================

-- Asset types (e.g. CREDITS, COINS, etc.)
CREATE TABLE IF NOT EXISTS asset_types (
    id   SERIAL PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    description TEXT
);

-- Users
CREATE TABLE IF NOT EXISTS users (
    id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL
);

-- Wallets (one per user per asset type in future; currently one per user)
CREATE TABLE IF NOT EXISTS wallets (
    id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    CONSTRAINT wallets_user_id_key UNIQUE (user_id)
);

-- Ledger entries (append-only, double-entry)
CREATE TABLE IF NOT EXISTS ledger_entries (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    wallet_id            UUID NOT NULL REFERENCES wallets(id),
    counterpart_wallet_id UUID REFERENCES wallets(id),
    asset_id             INT NOT NULL REFERENCES asset_types(id),
    amount               NUMERIC NOT NULL,
    type                 TEXT NOT NULL,
    reference_id         TEXT,
    created_at           TIMESTAMP DEFAULT NOW(),
    CONSTRAINT ledger_amount_nonzero CHECK (amount <> 0)
);

-- Idempotency keys
CREATE TABLE IF NOT EXISTS idempotency_keys (
    idempotency_key TEXT PRIMARY KEY,
    request_hash    TEXT NOT NULL,
    response        JSONB NOT NULL,
    created_at      TIMESTAMP DEFAULT NOW()
);

-- ============================================================
-- Indexes
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_ledger_wallet_id
    ON ledger_entries(wallet_id);

CREATE INDEX IF NOT EXISTS idx_ledger_wallet_created
    ON ledger_entries(wallet_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ledger_asset
    ON ledger_entries(asset_id);

-- ============================================================
-- Seed: Asset Types
-- ============================================================
INSERT INTO asset_types (name, description) VALUES
    ('CREDITS', 'Standard platform credits')
ON CONFLICT (name) DO NOTHING;

-- ============================================================
-- Seed: Users (Treasury + 2 regular users)
-- ============================================================
INSERT INTO users (id, name) VALUES
    ('00000000-0000-0000-0000-000000000000', 'Treasury'),
    ('11111111-1111-1111-1111-111111111111', 'user1'),
    ('22222222-2222-2222-2222-222222222222', 'user2')
ON CONFLICT (id) DO NOTHING;

-- ============================================================
-- Seed: Wallets
-- ============================================================
INSERT INTO wallets (user_id) VALUES
    ('00000000-0000-0000-0000-000000000000'),
    ('11111111-1111-1111-1111-111111111111'),
    ('22222222-2222-2222-2222-222222222222')
ON CONFLICT (user_id) DO NOTHING;
