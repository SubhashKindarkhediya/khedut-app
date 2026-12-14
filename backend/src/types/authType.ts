import type { APP_LANGUAGE, OTP_PURPOSE } from "../constants/app";
import type { IUserAttributes } from "../interfaces/userInterface";

export type TSendOtpResponse = {
    countryCode: string;
    phone: string;
    purpose: OTP_PURPOSE;
    expiresInSeconds: number;
    provider: string;
    mockOtp?: string;
};

export type TVerifyOtpResponse = {
    accessToken: string;
    refreshToken: string;
    isNewUser: boolean;
    isProfileComplete: boolean;
    user: IUserAttributes;
};

export type TRefreshTokenResponse = {
    accessToken: string;
    refreshToken: string;
};

export type TAuthMeResponse = {
    user: IUserAttributes;
    language: APP_LANGUAGE;
};
