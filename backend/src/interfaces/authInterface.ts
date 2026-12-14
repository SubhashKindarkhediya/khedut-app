import type { APP_LANGUAGE, OTP_PURPOSE, TOKEN_TYPE, USER_TYPE } from "../constants/app";

export interface ISendOtpRequest {
    countryCode?: string;
    phone: string;
    purpose?: OTP_PURPOSE;
}

export interface IVerifyOtpRequest {
    countryCode?: string;
    phone: string;
    otpCode: string;
    purpose?: OTP_PURPOSE;
    language?: APP_LANGUAGE;
}

export interface IRefreshTokenRequest {
    refreshToken: string;
}

export interface IAuthTokenPayload {
    id: string;
    phone: string;
    language: APP_LANGUAGE;
    userType: USER_TYPE;
    status: string;
    tokenType: TOKEN_TYPE;
}
