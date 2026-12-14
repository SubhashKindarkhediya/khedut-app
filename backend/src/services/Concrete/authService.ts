import jwt from "jsonwebtoken";
import { delay, inject, injectable } from "tsyringe";
import { ENV_VARIABLE } from "../../configs/env";
import { APP_LANGUAGE, COMMON_STATUS, HTTP_STATUS, OTP_PURPOSE, TOKEN_TYPE, USER_TYPE } from "../../constants/app";
import { DI_TOKENS } from "../../constants/diTokens";
import { AUTH_ERROR_MESSAGES, USER_ERROR_MESSAGES } from "../../constants/errorMessages";
import { ApiError } from "../../helpers/apiError";
import type { IAuthTokenPayload, IRefreshTokenRequest, ISendOtpRequest, IUserAttributes, IVerifyOtpRequest } from "../../interfaces";
import { sequelize } from "../../models/psql";
import type { TAuthMeResponse, TRefreshTokenResponse, TSendOtpResponse, TVerifyOtpResponse } from "../../types";
import type { IAuthService } from "../Contracts/IAuthService";
import type { IOtpVerificationService } from "../Contracts/IOtpVerificationService";
import type { ISmsProvider } from "../Contracts/ISmsProvider";
import type { IUserService } from "../Contracts/IUserService";
import { OtpVerificationService } from "./otpVerificationService";
import { UserService } from "./userService";

@injectable()
export class AuthService implements IAuthService {
    constructor(
        @inject(delay(() => UserService))
        private userService: IUserService,
        @inject(delay(() => OtpVerificationService))
        private otpVerificationService: IOtpVerificationService,
        @inject(DI_TOKENS.SmsProvider)
        private smsProvider: ISmsProvider,
    ) {}

    private generateOtpCode(): string {
        if (ENV_VARIABLE.OTP_MOCK_MODE) {
            return ENV_VARIABLE.DEFAULT_OTP;
        }
        return String(Math.floor(100000 + Math.random() * 900000));
    }

    private buildTokenPayload(user: IUserAttributes, tokenType: TOKEN_TYPE): IAuthTokenPayload {
        return {
            id: user.id,
            phone: user.phone,
            language: user.language || APP_LANGUAGE.GU,
            userType: user.userType || USER_TYPE.FARMER,
            status: user.status || COMMON_STATUS.ACTIVE,
            tokenType,
        };
    }

    private generateTokenPair(user: IUserAttributes): TRefreshTokenResponse {
        const accessToken = jwt.sign(this.buildTokenPayload(user, TOKEN_TYPE.ACCESS), ENV_VARIABLE.JWT_SECRET, {
            expiresIn: ENV_VARIABLE.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"],
        });

        const refreshToken = jwt.sign(this.buildTokenPayload(user, TOKEN_TYPE.REFRESH), ENV_VARIABLE.JWT_REFRESH_SECRET, {
            expiresIn: ENV_VARIABLE.JWT_REFRESH_EXPIRES_IN as jwt.SignOptions["expiresIn"],
        });

        return { accessToken, refreshToken };
    }

    async sendOtp(reqData: ISendOtpRequest, language: APP_LANGUAGE = APP_LANGUAGE.GU): Promise<TSendOtpResponse> {
        const countryCode = reqData.countryCode || "+91";
        const purpose = reqData.purpose || OTP_PURPOSE.LOGIN;
        const otpCode = this.generateOtpCode();
        const expiresAt = new Date(Date.now() + ENV_VARIABLE.OTP_EXPIRY_MINUTES * 60 * 1000);

        await sequelize.transaction(async (transaction) => {
            await this.otpVerificationService.delete(
                {
                    countryCode,
                    phone: reqData.phone,
                    purpose,
                    isVerified: false,
                },
                { transaction },
            );

            await this.otpVerificationService.create(
                {
                    countryCode,
                    phone: reqData.phone,
                    otpCode,
                    purpose,
                    expiresAt,
                    attempts: 0,
                    isVerified: false,
                },
                { transaction },
            );
        });

        const smsResult = await this.smsProvider.sendOtp(reqData.phone, countryCode, otpCode, language);

        return {
            countryCode,
            phone: reqData.phone,
            purpose,
            expiresInSeconds: ENV_VARIABLE.OTP_EXPIRY_MINUTES * 60,
            provider: smsResult.provider,
            ...(ENV_VARIABLE.OTP_MOCK_MODE ? { mockOtp: otpCode } : {}),
        };
    }

    async verifyOtp(reqData: IVerifyOtpRequest): Promise<TVerifyOtpResponse> {
        const countryCode = reqData.countryCode || "+91";
        const purpose = reqData.purpose || OTP_PURPOSE.LOGIN;

        const otpRecord = await this.otpVerificationService.findOne(
            {
                countryCode,
                phone: reqData.phone,
                purpose,
                isVerified: false,
            },
            {
                order: [["createdAt", "DESC"]],
            },
        );

        if (!otpRecord) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, AUTH_ERROR_MESSAGES.OTP_NOT_FOUND);
        }

        if (otpRecord.attempts >= ENV_VARIABLE.OTP_MAX_ATTEMPTS) {
            throw new ApiError(HTTP_STATUS.TOO_MANY_REQUESTS, AUTH_ERROR_MESSAGES.OTP_MAX_ATTEMPTS_EXCEEDED);
        }

        if (new Date() > new Date(otpRecord.expiresAt)) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, AUTH_ERROR_MESSAGES.OTP_EXPIRED);
        }

        if (otpRecord.otpCode !== reqData.otpCode) {
            await this.otpVerificationService.update({ id: otpRecord.id }, { attempts: otpRecord.attempts + 1 });
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, AUTH_ERROR_MESSAGES.INVALID_OTP);
        }

        const result = await sequelize.transaction(async (transaction) => {
            await this.otpVerificationService.update(
                { id: otpRecord.id },
                {
                    isVerified: true,
                    verifiedAt: new Date(),
                },
                { transaction },
            );

            const existingUser = await this.userService.findOne({ phone: reqData.phone }, { transaction });

            if (!existingUser) {
                const createdUser = await this.userService.create(
                    {
                        countryCode,
                        phone: reqData.phone,
                        language: reqData.language || APP_LANGUAGE.GU,
                        userType: USER_TYPE.FARMER,
                        status: COMMON_STATUS.ACTIVE,
                        isProfileComplete: false,
                        lastLoginAt: new Date(),
                    },
                    { transaction },
                );

                return {
                    user: createdUser.toJSON() as IUserAttributes,
                    isNewUser: true,
                };
            }

            if (existingUser.status === COMMON_STATUS.INACTIVE) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, AUTH_ERROR_MESSAGES.USER_INACTIVE);
            }

            const [, updatedRows] = await this.userService.update(
                { id: existingUser.id },
                { lastLoginAt: new Date() },
                {
                    transaction,
                    userId: existingUser.id,
                },
            );

            const userJson = (updatedRows?.[0] ? updatedRows[0].toJSON() : existingUser.toJSON()) as IUserAttributes;

            return {
                user: userJson,
                isNewUser: false,
            };
        });

        const { accessToken, refreshToken } = this.generateTokenPair(result.user);

        return {
            accessToken,
            refreshToken,
            isNewUser: result.isNewUser,
            isProfileComplete: Boolean(result.user.isProfileComplete),
            user: result.user,
        };
    }

    async refreshToken(reqData: IRefreshTokenRequest): Promise<TRefreshTokenResponse> {
        let decoded: IAuthTokenPayload;

        try {
            decoded = jwt.verify(reqData.refreshToken, ENV_VARIABLE.JWT_REFRESH_SECRET) as IAuthTokenPayload;
        } catch {
            throw new ApiError(HTTP_STATUS.UNAUTHORIZED, AUTH_ERROR_MESSAGES.INVALID_REFRESH_TOKEN);
        }

        if (!decoded?.id || decoded.tokenType !== TOKEN_TYPE.REFRESH) {
            throw new ApiError(HTTP_STATUS.UNAUTHORIZED, AUTH_ERROR_MESSAGES.INVALID_REFRESH_TOKEN);
        }

        const userRecord = await this.userService.findByPk(decoded.id);
        if (!userRecord) {
            throw new ApiError(HTTP_STATUS.UNAUTHORIZED, AUTH_ERROR_MESSAGES.INVALID_REFRESH_TOKEN);
        }

        const user = userRecord.toJSON() as IUserAttributes;
        if (user.status === COMMON_STATUS.INACTIVE) {
            throw new ApiError(HTTP_STATUS.FORBIDDEN, AUTH_ERROR_MESSAGES.USER_INACTIVE);
        }

        return this.generateTokenPair(user);
    }

    async getMe(userId: string, preferredLanguage?: APP_LANGUAGE): Promise<TAuthMeResponse> {
        const userRecord = await this.userService.findByPk(userId);
        if (!userRecord) {
            throw new ApiError(HTTP_STATUS.NOT_FOUND, USER_ERROR_MESSAGES.NOT_FOUND);
        }

        const user = userRecord.toJSON() as IUserAttributes;
        const language = preferredLanguage || user.language || APP_LANGUAGE.GU;

        return {
            user,
            language,
        };
    }
}
