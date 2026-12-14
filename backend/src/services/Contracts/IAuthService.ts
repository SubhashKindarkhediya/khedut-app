import type { APP_LANGUAGE } from "../../constants/app";
import type { IRefreshTokenRequest, ISendOtpRequest, IVerifyOtpRequest } from "../../interfaces";
import type { TAuthMeResponse, TRefreshTokenResponse, TSendOtpResponse, TVerifyOtpResponse } from "../../types";

export interface IAuthService {
    sendOtp(reqData: ISendOtpRequest, language?: APP_LANGUAGE): Promise<TSendOtpResponse>;
    verifyOtp(reqData: IVerifyOtpRequest): Promise<TVerifyOtpResponse>;
    refreshToken(reqData: IRefreshTokenRequest): Promise<TRefreshTokenResponse>;
    getMe(userId: string, preferredLanguage?: APP_LANGUAGE): Promise<TAuthMeResponse>;
}
