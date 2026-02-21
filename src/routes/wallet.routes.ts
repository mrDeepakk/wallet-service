import { Router } from "express";
import { healthCheck } from "../controllers/health.controller";
import { topup, spend, balance, bonus } from "../controllers/wallet.controller";
import { idempotencyMiddleware } from "../middleware/idempotency.middleware";
import { validate, walletOperationSchema } from "../middleware/validate.middleware";

const router = Router();

router.get("/health", healthCheck);

router.post("/topup", validate(walletOperationSchema), idempotencyMiddleware, topup);
router.post("/bonus", validate(walletOperationSchema), idempotencyMiddleware, bonus);
router.post("/spend", validate(walletOperationSchema), idempotencyMiddleware, spend);

router.get("/:userId/balance", balance);

export default router;
