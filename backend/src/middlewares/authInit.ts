import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { ENV_VARIABLE } from "../configs/env";
import type { TAuthenticatedUser } from "../types/commonType";

export const authInit = (req: Request, _res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization;

    if (authHeader?.startsWith("Bearer ")) {
        const token = authHeader.slice(7).trim();
        if (token) {
            try {
                const decoded = jwt.verify(token, ENV_VARIABLE.JWT_SECRET) as TAuthenticatedUser;
                req.user = decoded;
            } catch {
                // Non-blocking in authInit; jwtAuth enforces strict verification on protected routes
            }
        }
    }

    next();
};
