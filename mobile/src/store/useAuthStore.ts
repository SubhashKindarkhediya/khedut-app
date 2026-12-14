import { create } from "zustand";
import { registerAuthCallbacks } from "../configs/apiClient";
import { queryClient } from "../configs/queryClient";
import { appStorage, secureStorage } from "../configs/storage";
import { STORAGE_KEYS } from "../constants";
import { isValidAppLanguage } from "../i18n";
import { authService } from "../services";
import type { IRefreshTokenResponse, IUser } from "../types";
import { useAppStore } from "./useAppStore";

interface IAuthState {
    user: IUser | null;
    accessToken: string | null;
    refreshToken: string | null;
    isAuthenticated: boolean;
    isBootstrapping: boolean;

    bootstrapSession: () => Promise<void>;
    setSession: (payload: { accessToken: string; refreshToken: string; user: IUser }) => Promise<void>;
    setTokens: (tokens: IRefreshTokenResponse) => Promise<void>;
    updateUser: (user: IUser) => void;
    logout: () => Promise<void>;
}

export const useAuthStore = create<IAuthState>((set, get) => ({
    user: null,
    accessToken: null,
    refreshToken: null,
    isAuthenticated: false,
    isBootstrapping: true,

    bootstrapSession: async () => {
        set({ isBootstrapping: true });

        registerAuthCallbacks({
            getAccessToken: () => get().accessToken,
            getRefreshToken: () => get().refreshToken,
            getLanguage: () => useAppStore.getState().language,
            onTokensRefreshed: async (tokens) => {
                await get().setTokens(tokens);
            },
            onAuthFailure: async () => {
                await get().logout();
            },
        });

        try {
            await useAppStore.getState().hydrateLanguage();

            const [storedAccessToken, storedRefreshToken] = await Promise.all([secureStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN), secureStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN)]);

            if (!storedAccessToken || !storedRefreshToken) {
                set({
                    user: null,
                    accessToken: null,
                    refreshToken: null,
                    isAuthenticated: false,
                });
                return;
            }

            set({
                accessToken: storedAccessToken,
                refreshToken: storedRefreshToken,
            });

            const meResponse = await authService.getMe();
            set({
                user: meResponse.user,
                isAuthenticated: true,
            });

            if (isValidAppLanguage(meResponse.language)) {
                await useAppStore.getState().setLanguage(meResponse.language);
            }

            await useAppStore
                .getState()
                .loadFarmYears()
                .catch(() => undefined);
        } catch {
            await Promise.all([secureStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN), secureStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN)]);
            set({
                user: null,
                accessToken: null,
                refreshToken: null,
                isAuthenticated: false,
            });
        } finally {
            set({ isBootstrapping: false });
        }
    },

    setSession: async ({ accessToken, refreshToken, user }) => {
        await Promise.all([secureStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, accessToken), secureStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, refreshToken)]);
        set({
            accessToken,
            refreshToken,
            user,
            isAuthenticated: true,
        });
        await useAppStore
            .getState()
            .loadFarmYears()
            .catch(() => undefined);
    },

    setTokens: async ({ accessToken, refreshToken }) => {
        await Promise.all([secureStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, accessToken), secureStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, refreshToken)]);
        set({ accessToken, refreshToken });
    },

    updateUser: (user) => {
        set({ user });
    },

    logout: async () => {
        await Promise.all([secureStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN), secureStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN), appStorage.removeItem(STORAGE_KEYS.ACTIVE_FARM_YEAR_ID)]);
        queryClient.clear();
        useAppStore.getState().resetAppState();
        set({
            user: null,
            accessToken: null,
            refreshToken: null,
            isAuthenticated: false,
        });
    },
}));
