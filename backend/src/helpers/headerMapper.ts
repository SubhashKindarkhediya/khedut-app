import type { NextFunction, Request, Response } from "express";
import { v4 as uuidv4 } from "uuid";
import type { TCustomHeaders } from "../types/commonType";

const getHeaderValue = (header: string | string[] | undefined): string | undefined => {
    if (Array.isArray(header)) {
        return header[0];
    }
    return header;
};

export const headerMapper = (req: Request, res: Response, next: NextFunction): void => {
    const requestId = getHeaderValue(req.headers["x-request-id"]) || uuidv4();
    const forwardedFor = getHeaderValue(req.headers["x-forwarded-for"]);

    const customHeaders: TCustomHeaders = {
        requestId,
        deviceType: getHeaderValue(req.headers["x-device-type"]),
        appVersion: getHeaderValue(req.headers["x-app-version"]),
        timezone: getHeaderValue(req.headers["x-timezone"]),
        language: getHeaderValue(req.headers["accept-language"]),
        ipAddress: forwardedFor ? forwardedFor.split(",")[0].trim() : req.ip,
        userAgent: getHeaderValue(req.headers["user-agent"]),
    };

    req.requestId = requestId;
    req.customHeaders = customHeaders;
    res.setHeader("x-request-id", requestId);

    next();
};
