import { apiClient } from "../configs/apiClient";
import { API_ENDPOINTS, DEFAULT_COUNTRY_CODE, OTP_PURPOSE } from "../constants";
import type { IApiResponse, IAuthMeResponse, IRefreshTokenResponse, ISendOtpPayload, ISendOtpResponse, IUpdateProfilePayload, IUser, IVerifyOtpPayload, IVerifyOtpResponse } from "../types";

export const authService = {
    async sendOtp(payload: ISendOtpPayload): Promise<ISendOtpResponse> {
        const response = await apiClient.post<IApiResponse<ISendOtpResponse>>(API_ENDPOINTS.AUTH.SEND_OTP, {
            countryCode: payload.countryCode || DEFAULT_COUNTRY_CODE,
            phone: payload.phone,
            purpose: payload.purpose || OTP_PURPOSE.LOGIN,
        });
        return response.data.data;
    },

    async verifyOtp(payload: IVerifyOtpPayload): Promise<IVerifyOtpResponse> {
        const response = await apiClient.post<IApiResponse<IVerifyOtpResponse>>(API_ENDPOINTS.AUTH.VERIFY_OTP, {
            countryCode: payload.countryCode || DEFAULT_COUNTRY_CODE,
            phone: payload.phone,
            otpCode: payload.otpCode,
            purpose: payload.purpose || OTP_PURPOSE.LOGIN,
            ...(payload.language ? { language: payload.language } : {}),
        });
        return response.data.data;
    },

    async refreshToken(refreshToken: string): Promise<IRefreshTokenResponse> {
        const response = await apiClient.post<IApiResponse<IRefreshTokenResponse>>(API_ENDPOINTS.AUTH.REFRESH_TOKEN, {
            refreshToken,
        });
        return response.data.data;
    },

    async getMe(): Promise<IAuthMeResponse> {
        const response = await apiClient.get<IApiResponse<IAuthMeResponse>>(API_ENDPOINTS.AUTH.ME);
        return response.data.data;
    },

    async updateProfile(userId: string, payload: IUpdateProfilePayload): Promise<IUser | null> {
        const response = await apiClient.put<IApiResponse<IUser | null>>(API_ENDPOINTS.USER.BY_ID(userId), payload);
        return response.data.data;
    },
};
