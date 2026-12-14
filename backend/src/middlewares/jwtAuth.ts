import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { ENV_VARIABLE } from "../configs/env";
import { HTTP_STATUS, TOKEN_TYPE } from "../constants/app";
import { ERROR_MESSAGES } from "../constants/errorMessages";
import { ApiError } from "../helpers/apiError";
import type { TAuthenticatedUser } from "../types/commonType";

export const jwtAuth = (req: Request, _res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization;

    if (!authHeader?.startsWith("Bearer ")) {
        next(new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED));
        return;
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
        next(new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED));
        return;
    }

    try {
        const decoded = jwt.verify(token, ENV_VARIABLE.JWT_SECRET) as TAuthenticatedUser & { tokenType?: string };
        if (decoded.tokenType && decoded.tokenType !== TOKEN_TYPE.ACCESS) {
            next(new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.INVALID_TOKEN));
            return;
        }
        req.user = decoded;
        next();
    } catch (error) {
        next(error);
    }
};
