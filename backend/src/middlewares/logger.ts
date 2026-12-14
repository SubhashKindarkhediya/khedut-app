import type { NextFunction, Request, Response } from "express";
import { logger } from "../configs/logger";

export const apiLogger = (req: Request, res: Response, next: NextFunction): void => {
    const startTime = Date.now();

    res.on("finish", () => {
        const durationMs = Date.now() - startTime;
        const logMessage = `${req.method} ${req.originalUrl} ${res.statusCode} - ${durationMs}ms`;
        const meta = {
            requestId: req.requestId,
            ip: req.customHeaders?.ipAddress || req.ip,
        };

        if (res.statusCode >= 500) {
            logger.error(logMessage, meta);
        } else if (res.statusCode >= 400) {
            logger.warn(logMessage, meta);
        } else {
            logger.http(logMessage, meta);
        }
    });

    next();
};
