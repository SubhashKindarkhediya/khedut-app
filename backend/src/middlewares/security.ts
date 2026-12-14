import rateLimit from "express-rate-limit";
import { ENV_VARIABLE } from "../configs/env";
import { HTTP_STATUS } from "../constants/app";
import { ERROR_MESSAGES } from "../constants/errorMessages";

export const apiRateLimit = rateLimit({
    windowMs: ENV_VARIABLE.RATE_LIMIT_WINDOW_MS,
    max: ENV_VARIABLE.RATE_LIMIT_MAX_REQUESTS,
    standardHeaders: true,
    legacyHeaders: false,
    statusCode: HTTP_STATUS.TOO_MANY_REQUESTS,
    message: {
        success: false,
        statusCode: HTTP_STATUS.TOO_MANY_REQUESTS,
        message: ERROR_MESSAGES.TOO_MANY_REQUESTS,
    },
});
