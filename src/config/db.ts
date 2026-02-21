import { Pool } from "pg";
import { env } from "./env";

export const pool = new Pool({
    connectionString: env.DATABASE_URL,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
    ssl: {
        rejectUnauthorized: false
    }
});

pool.on("connect", () => {
    console.log("Connected to PostgreSQL");
});

pool.on("error", (err: Error) => {
    console.error("Unexpected DB pool error", err);
});
