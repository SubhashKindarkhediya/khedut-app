import type { NextFunction, Request, Response } from "express";
import { ENV_VARIABLE } from "../configs/env";
import { logger } from "../configs/logger";
import { ENVIRONMENTS, HTTP_STATUS } from "../constants/app";
import { ERROR_MESSAGES } from "../constants/errorMessages";
import { ApiError } from "../helpers/apiError";
import type { TApiResponse } from "../types/commonType";

export const errorConverter = (err: unknown, _req: Request, _res: Response, next: NextFunction): void => {
    if (err instanceof ApiError) {
        next(err);
        return;
    }

    const errorObj = err as Error & { statusCode?: number; code?: number | string; errors?: unknown };
    let statusCode: number = errorObj?.statusCode || HTTP_STATUS.INTERNAL_SERVER_ERROR;
    let message: string = errorObj?.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR;

    if (errorObj?.name === "CastError" || errorObj?.name === "ValidationError") {
        statusCode = HTTP_STATUS.BAD_REQUEST;
    } else if (errorObj?.name === "SequelizeValidationError" || errorObj?.name === "SequelizeUniqueConstraintError") {
        statusCode = HTTP_STATUS.BAD_REQUEST;
    } else if (errorObj?.name === "JsonWebTokenError") {
        statusCode = HTTP_STATUS.UNAUTHORIZED;
        message = ERROR_MESSAGES.INVALID_TOKEN;
    } else if (errorObj?.name === "TokenExpiredError") {
        statusCode = HTTP_STATUS.UNAUTHORIZED;
        message = ERROR_MESSAGES.TOKEN_EXPIRED;
    }

    const convertedError = new ApiError(statusCode, message, false, errorObj?.errors, errorObj?.stack);
    next(convertedError);
};

export const errorHandler = (err: ApiError, req: Request, res: Response, _next: NextFunction): Response<TApiResponse> => {
    const statusCode = err.statusCode || HTTP_STATUS.INTERNAL_SERVER_ERROR;
    const message = err.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR;

    logger.error(`${req.method} ${req.originalUrl} - ${statusCode} - ${message}`, {
        requestId: req.requestId,
        stack: err.stack,
    });

    const response: TApiResponse = {
        success: false,
        statusCode,
        message,
        ...(ENV_VARIABLE.NODE_ENV.toUpperCase() === ENVIRONMENTS.DEVELOPMENT.toUpperCase() && {
            error: {
                details: err.errors,
                stack: err.stack,
            },
        }),
    };

    return res.status(statusCode).json(response);
};
