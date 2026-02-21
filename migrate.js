/**
 * migrate.js — Idempotent schema migration for Wallet Service
 * Run: node migrate.js
 */
const { Pool } = require("pg");
require("dotenv").config();

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

async function migrate() {
    const client = await pool.connect();
    try {
        console.log("Starting migration...\n");

        // 1. Asset types
        await client.query(`
            CREATE TABLE IF NOT EXISTS asset_types (
                id   SERIAL PRIMARY KEY,
                name TEXT NOT NULL UNIQUE,
                description TEXT
            )
        `);
        console.log("[1] asset_types table ready");

        // 2. Users (ensure gen_random_uuid default)
        await client.query(`
            CREATE TABLE IF NOT EXISTS users (
                id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                name TEXT NOT NULL
            )
        `);
        console.log("[2] users table ready");

        // 3. Wallets
        await client.query(`
            CREATE TABLE IF NOT EXISTS wallets (
                id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                user_id UUID NOT NULL REFERENCES users(id),
                CONSTRAINT wallets_user_id_key UNIQUE (user_id)
            )
        `);
        console.log("[3] wallets table ready");

        // 4. Add counterpart_wallet_id + asset_id to ledger_entries
        await client.query(`
            CREATE TABLE IF NOT EXISTS ledger_entries (
                id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                wallet_id             UUID NOT NULL REFERENCES wallets(id),
                counterpart_wallet_id UUID REFERENCES wallets(id),
                asset_id              INT NOT NULL REFERENCES asset_types(id),
                amount                NUMERIC NOT NULL,
                type                  TEXT NOT NULL,
                reference_id          TEXT,
                created_at            TIMESTAMP DEFAULT NOW(),
                CONSTRAINT ledger_amount_nonzero CHECK (amount <> 0)
            )
        `);
        // Add new columns if table already existed
        await client.query(`ALTER TABLE ledger_entries ADD COLUMN IF NOT EXISTS counterpart_wallet_id UUID REFERENCES wallets(id)`).catch(() => { });
        await client.query(`ALTER TABLE ledger_entries ADD COLUMN IF NOT EXISTS asset_id INT REFERENCES asset_types(id)`).catch(() => { });
        await client.query(`ALTER TABLE ledger_entries ADD COLUMN IF NOT EXISTS reference_id TEXT`).catch(() => { });
        console.log("[4] ledger_entries table ready");

        // 5. Idempotency keys — per-user scoped, hash-validated
        //
        // Migration guard: if the old table exists without user_id, drop it.
        // This is safe because old idempotency records are not replayable after
        // a schema change (user scope was never tracked). A fresh table forces
        // clients to re-issue requests once after the upgrade.
        await client.query(`
            DO $$
            BEGIN
                IF EXISTS (
                    SELECT 1 FROM information_schema.tables
                    WHERE table_name = 'idempotency_keys'
                ) AND NOT EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_name = 'idempotency_keys' AND column_name = 'user_id'
                ) THEN
                    DROP TABLE idempotency_keys;
                END IF;
            END $$;
        `);

        await client.query(`
            CREATE TABLE IF NOT EXISTS idempotency_keys (
                id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
                user_id         UUID        NOT NULL REFERENCES users(id),
                idempotency_key TEXT        NOT NULL,
                request_hash    TEXT        NOT NULL,
                response        JSONB       NOT NULL,
                status          TEXT        NOT NULL DEFAULT 'completed',
                created_at      TIMESTAMP   NOT NULL DEFAULT NOW(),
                expires_at      TIMESTAMP   NOT NULL DEFAULT NOW() + INTERVAL '24 hours',

                CONSTRAINT uq_user_idempotency_key UNIQUE (user_id, idempotency_key)
            )
        `);
        console.log("[5] idempotency_keys table ready");

        // 6. Indexes
        await client.query(`CREATE INDEX IF NOT EXISTS idx_ledger_wallet_id ON ledger_entries(wallet_id)`);
        await client.query(`CREATE INDEX IF NOT EXISTS idx_ledger_wallet_created ON ledger_entries(wallet_id, created_at DESC)`);
        await client.query(`CREATE INDEX IF NOT EXISTS idx_ledger_asset ON ledger_entries(asset_id)`);

        // Idempotency indexes
        // The UNIQUE constraint already creates an implicit index on (user_id, idempotency_key).
        // We add a separate index on expires_at to support efficient TTL pruning
        // (e.g., DELETE FROM idempotency_keys WHERE expires_at < NOW()).
        await client.query(`
            CREATE INDEX IF NOT EXISTS idx_idempotency_expires_at
            ON idempotency_keys (expires_at)
        `);
        console.log("[6] Indexes ready");

        // 7. Seed asset types
        await client.query(`
            INSERT INTO asset_types (name, description)
            VALUES ('CREDITS', 'Standard platform credits')
            ON CONFLICT (name) DO NOTHING
        `);
        console.log("[7] Asset types seeded");

        // 8. Seed users
        await client.query(`
            INSERT INTO users (id, name) VALUES
                ('00000000-0000-0000-0000-000000000000', 'Treasury'),
                ('11111111-1111-1111-1111-111111111111', 'User A'),
                ('22222222-2222-2222-2222-222222222222', 'User B')
            ON CONFLICT (id) DO NOTHING
        `);
        console.log("[8] Users seeded");

        // 9. Seed wallets (provide explicit UUIDs — live DB has no DEFAULT on wallets.id)
        const { v4: uuidv4 } = require("uuid");
        const walletSeeds = [
            { userId: "00000000-0000-0000-0000-000000000000" },
            { userId: "11111111-1111-1111-1111-111111111111" },
            { userId: "22222222-2222-2222-2222-222222222222" }
        ];
        for (const { userId } of walletSeeds) {
            await client.query(
                `INSERT INTO wallets (id, user_id) VALUES ($1, $2) ON CONFLICT (user_id) DO NOTHING`,
                [uuidv4(), userId]
            );
        }
        console.log("[9] Wallets seeded");

        console.log("\nMigration complete!");
    } catch (err) {
        console.error("Migration failed:", err.message);
        process.exit(1);
    } finally {
        client.release();
        await pool.end();
    }
}

migrate();
