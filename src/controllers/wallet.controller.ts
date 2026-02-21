import { Request, Response, NextFunction } from "express";
import * as walletService from "../services/wallet.service";
import { IdempotencyContext } from "../types";

export const topup = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { userId, assetId, amount } = req.body;
        const idempotency = (req as any).idempotency as IdempotencyContext;
        const result = await walletService.topup(userId, assetId, amount, idempotency);
        res.status(200).json(result);
    } catch (err) {
        next(err);
    }
};

export const bonus = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { userId, assetId, amount } = req.body;
        const idempotency = (req as any).idempotency as IdempotencyContext;
        const result = await walletService.bonus(userId, assetId, amount, idempotency);
        res.status(200).json(result);
    } catch (err) {
        next(err);
    }
};

export const spend = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { userId, assetId, amount } = req.body;
        const idempotency = (req as any).idempotency as IdempotencyContext;
        const result = await walletService.spend(userId, assetId, amount, idempotency);
        res.status(200).json(result);
    } catch (err) {
        next(err);
    }
};

export const balance = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const userId = req.params.userId as string;
        const assetId = parseInt(req.query.assetId as string) || 1;
        const result = await walletService.getBalance(userId, assetId);
        res.status(200).json(result);
    } catch (err) {
        next(err);
    }
};
