import type { NextFunction, Request, Response } from "express";
import { autoInjectable, delay, inject } from "tsyringe";
import { HTTP_STATUS } from "../constants/app";
import { ERROR_MESSAGES } from "../constants/errorMessages";
import { AUTH_SUCCESS_MESSAGES } from "../constants/successMessages";
import { ApiError } from "../helpers/apiError";
import { normalizeLanguage, resolveRequestLanguage, sendSuccessResponse } from "../helpers/utils";
import type { IRefreshTokenRequest, ISendOtpRequest, IVerifyOtpRequest } from "../interfaces";
import { AuthService } from "../services/Concrete/authService";
import type { IAuthService } from "../services/Contracts/IAuthService";

@autoInjectable()
export class AuthController {
    constructor(
        @inject(delay(() => AuthService))
        private authService: IAuthService,
    ) {}

    sendOtp = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as ISendOtpRequest;
            const language = resolveRequestLanguage(req);
            const result = await this.authService.sendOtp(reqData, language);
            sendSuccessResponse(res, HTTP_STATUS.OK, AUTH_SUCCESS_MESSAGES.OTP_SENT, result);
        } catch (error) {
            next(error);
        }
    };

    verifyOtp = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as IVerifyOtpRequest;
            const result = await this.authService.verifyOtp(reqData);
            sendSuccessResponse(res, HTTP_STATUS.OK, AUTH_SUCCESS_MESSAGES.OTP_VERIFIED, result);
        } catch (error) {
            next(error);
        }
    };

    refreshToken = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as IRefreshTokenRequest;
            const result = await this.authService.refreshToken(reqData);
            sendSuccessResponse(res, HTTP_STATUS.OK, AUTH_SUCCESS_MESSAGES.TOKEN_REFRESHED, result);
        } catch (error) {
            next(error);
        }
    };

    getMe = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            if (!req.user?.id) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const headerLang = req.customHeaders?.language ? normalizeLanguage(req.customHeaders.language) : undefined;
            const result = await this.authService.getMe(req.user.id, headerLang);
            sendSuccessResponse(res, HTTP_STATUS.OK, AUTH_SUCCESS_MESSAGES.PROFILE_FETCHED, result);
        } catch (error) {
            next(error);
        }
    };
}
