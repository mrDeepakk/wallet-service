import { pool } from "../config/db";

export const withTransaction = async <T>(
    callback: (client: any) => Promise<T>
): Promise<T> => {

    const client = await pool.connect();

    try {
        await client.query("BEGIN");
        const result = await callback(client);
        await client.query("COMMIT");
        return result;
    } catch (err) {
        await client.query("ROLLBACK");
        throw err;
    } finally {
        client.release();
    }
};
