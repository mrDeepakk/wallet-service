import { Request, Response, NextFunction } from "express";
import { z, ZodSchema } from "zod";

// Zod v4 enforces strict RFC 4122 UUIDs; use regex to accept any UUID-shaped string
export const uuidSchema = z
    .string()
    .regex(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
        { message: "Must be a valid UUID (xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx)" }
    );

export const walletOperationSchema = z.object({
    userId: uuidSchema,
    assetId: z.number({ error: "assetId is required" }).int().positive(),
    amount: z
        .number({ error: "amount is required" })
        .positive({ message: "amount must be a positive number" })
        .finite()
});

export const validate = (schema: ZodSchema) => {
    return (req: Request, res: Response, next: NextFunction) => {
        const result = schema.safeParse(req.body);
        if (!result.success) {
            return res.status(400).json({
                message: "Validation failed",
                errors: result.error.issues.map((e) => ({
                    field: e.path.join("."),
                    message: e.message
                }))
            });
        }
        req.body = result.data; // use coerced/validated data
        next();
    };
};
