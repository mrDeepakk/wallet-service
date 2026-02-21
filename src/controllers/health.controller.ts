import { Request, Response } from "express";
import { pool } from "../config/db";

export const healthCheck = async (req: Request, res: Response) => {
    try {
        await pool.query("SELECT 1");
        res.status(200).json({ status: "OK", db: "connected" });
    } catch {
        res.status(503).json({ status: "ERROR", db: "unreachable" });
    }
};
