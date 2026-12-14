import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";
import Constants from "expo-constants";
import { Platform } from "react-native";
import { API_ENDPOINTS, APP_LANGUAGE } from "../constants";
import type { IApiResponse, IRefreshTokenResponse } from "../types";
import { ENV } from "./env";

interface IAuthCallbacks {
    getAccessToken: () => string | null;
    getRefreshToken: () => string | null;
    getLanguage: () => APP_LANGUAGE;
    onTokensRefreshed: (tokens: IRefreshTokenResponse) => Promise<void>;
    onAuthFailure: () => Promise<void>;
}

interface IRetryableRequestConfig extends InternalAxiosRequestConfig {
    _retry?: boolean;
}

let authCallbacks: IAuthCallbacks | null = null;
let isRefreshing = false;
let failedQueue: Array<{
    resolve: (token: string) => void;
    reject: (error: unknown) => void;
}> = [];

export const registerAuthCallbacks = (callbacks: IAuthCallbacks): void => {
    authCallbacks = callbacks;
};

const flushFailedQueue = (error: unknown, newAccessToken: string | null): void => {
    for (const pending of failedQueue) {
        if (error || !newAccessToken) {
            pending.reject(error);
        } else {
            pending.resolve(newAccessToken);
        }
    }
    failedQueue = [];
};

export const apiClient = axios.create({
    baseURL: ENV.API_URL,
    timeout: 15000,
    headers: {
        "Content-Type": "application/json",
    },
});

apiClient.interceptors.request.use(
    (config) => {
        const accessToken = authCallbacks?.getAccessToken();
        const language = authCallbacks?.getLanguage() || APP_LANGUAGE.GU;

        if (accessToken) {
            config.headers.Authorization = `Bearer ${accessToken}`;
        }

        config.headers["accept-language"] = language;
        config.headers["x-device-type"] = Platform.OS;
        config.headers["x-app-version"] = Constants.expoConfig?.version || "1.0.0";
        config.headers["x-timezone"] = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata";
        return config;
    },
    (error) => Promise.reject(error),
);

apiClient.interceptors.response.use(
    (response) => response,
    async (error: AxiosError) => {
        const originalRequest = error.config as IRetryableRequestConfig | undefined;
        const status = error.response?.status;
        const requestUrl = originalRequest?.url || "";

        const isAuthPublicEndpoint = requestUrl.includes(API_ENDPOINTS.AUTH.SEND_OTP) || requestUrl.includes(API_ENDPOINTS.AUTH.VERIFY_OTP) || requestUrl.includes(API_ENDPOINTS.AUTH.REFRESH_TOKEN);

        if (status !== 401 || !originalRequest || originalRequest._retry || isAuthPublicEndpoint) {
            return Promise.reject(error);
        }

        const refreshToken = authCallbacks?.getRefreshToken();
        if (!refreshToken) {
            await authCallbacks?.onAuthFailure();
            return Promise.reject(error);
        }

        if (isRefreshing) {
            return new Promise<string>((resolve, reject) => {
                failedQueue.push({ resolve, reject });
            }).then((newAccessToken) => {
                originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
                return apiClient(originalRequest);
            });
        }

        originalRequest._retry = true;
        isRefreshing = true;

        try {
            const refreshResponse = await axios.post<IApiResponse<IRefreshTokenResponse>>(
                `${ENV.API_URL}${API_ENDPOINTS.AUTH.REFRESH_TOKEN}`,
                { refreshToken },
                { headers: { "Content-Type": "application/json" } },
            );

            const tokens = refreshResponse.data.data;
            await authCallbacks?.onTokensRefreshed(tokens);
            flushFailedQueue(null, tokens.accessToken);

            originalRequest.headers.Authorization = `Bearer ${tokens.accessToken}`;
            return apiClient(originalRequest);
        } catch (refreshError) {
            flushFailedQueue(refreshError, null);
            await authCallbacks?.onAuthFailure();
            return Promise.reject(refreshError);
        } finally {
            isRefreshing = false;
        }
    },
);
