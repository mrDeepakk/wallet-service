import { Request, Response, NextFunction } from "express";
import { logger } from "../utils/logger";

export const errorHandler = (
    err: any,
    req: Request,
    res: Response,
    next: NextFunction
) => {
    const status = err.status || 500;

    if (status >= 500) {
        logger.error(err.message, { stack: err.stack });
    } else {
        logger.info(`Business error [${status}]: ${err.message}`);
    }

    res.status(status).json({
        message: err.message || "Internal Server Error"
    });
};
