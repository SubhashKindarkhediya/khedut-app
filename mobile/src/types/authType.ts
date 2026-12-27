import type { APP_LANGUAGE, COMMON_STATUS, OTP_PURPOSE, USER_TYPE } from "../constants/app";
import type { ICommonTimestamps } from "./commonType";

export interface IUser extends ICommonTimestamps {
    id: string;
    countryCode: string;
    phone: string;
    name?: string | null;
    language: APP_LANGUAGE;
    userType: USER_TYPE;
    village?: string | null;
    taluka?: string | null;
    district?: string | null;
    state?: string | null;
    pincode?: string | null;
    profileImage?: string | null;
    isProfileComplete: boolean;
    status: COMMON_STATUS;
    lastLoginAt?: string | null;
}

export interface ISendOtpPayload {
    countryCode?: string;
    phone: string;
    purpose?: OTP_PURPOSE;
}

export interface ISendOtpResponse {
    countryCode: string;
    phone: string;
    purpose: OTP_PURPOSE;
    expiresInSeconds: number;
    provider: string;
    mockOtp?: string;
}

export interface IVerifyOtpPayload {
    countryCode?: string;
    phone: string;
    otpCode: string;
    purpose?: OTP_PURPOSE;
    language?: APP_LANGUAGE;
}

export interface IVerifyOtpResponse {
    accessToken: string;
    refreshToken: string;
    isNewUser: boolean;
    isProfileComplete: boolean;
    user: IUser;
}

export interface IRefreshTokenPayload {
    refreshToken: string;
}

export interface IRefreshTokenResponse {
    accessToken: string;
    refreshToken: string;
}

export interface IAuthMeResponse {
    user: IUser;
    language: APP_LANGUAGE;
}

export interface IUpdateProfilePayload {
    name?: string;
    language?: APP_LANGUAGE;
    pincode?: string | null;
    state?: string | null;
    district?: string | null;
    taluka?: string | null;
    village?: string | null;
    profileImage?: string | null;
    isProfileComplete?: boolean;
}
