import type { NextFunction, Request, Response } from "express";
import { HTTP_STATUS, type USER_TYPE } from "../constants/app";
import { ERROR_MESSAGES } from "../constants/errorMessages";
import { ApiError } from "../helpers/apiError";

/**
 * Restricts route access to users matching one of the allowed USER_TYPE roles.
 */
export const authorizeRoles = (...allowedRoles: USER_TYPE[]) => {
    return (req: Request, _res: Response, next: NextFunction): void => {
        if (!req.user) {
            next(new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED));
            return;
        }

        if (!req.user?.userType || !allowedRoles.includes(req.user.userType as USER_TYPE)) {
            next(new ApiError(HTTP_STATUS.FORBIDDEN, ERROR_MESSAGES.FORBIDDEN));
            return;
        }

        next();
    };
};
