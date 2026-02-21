import crypto from "crypto";
import { Request, Response, NextFunction } from "express";
import { IdempotencyContext } from "../types";

/**
 * Idempotency middleware — extracts key + userId, computes request hash.
 *
 * No DB interaction happens here. The actual check + row-level lock lives
 * INSIDE the service transaction to eliminate the TOCTOU race condition.
 *
 * Idempotency is scoped per user: the composite (userId, key) pair is what
 * guarantees uniqueness, preventing cross-user key collisions.
 */
export const idempotencyMiddleware = (req: Request, res: Response, next: NextFunction) => {
    const key = req.header("Idempotency-Key");

    if (!key) {
        return res.status(400).json({ message: "Idempotency-Key header is required" });
    }

    // userId must be present in the request body for all mutating wallet operations.
    const userId = req.body?.userId as string | undefined;
    if (!userId) {
        return res.status(400).json({ message: "userId is required in the request body" });
    }

    // Hash the full request body so we can detect same-key / different-payload abuse.
    const requestHash = crypto
        .createHash("sha256")
        .update(JSON.stringify(req.body))
        .digest("hex");

    (req as any).idempotency = { userId, key, requestHash } as IdempotencyContext;

    next();
};
