import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const isWeb = Platform.OS === "web";

/**
 * Wrapper around Expo SecureStore (with AsyncStorage fallback on Web)
 * for sensitive credentials like JWT access & refresh tokens.
 */
export const secureStorage = {
    async getItem(key: string): Promise<string | null> {
        if (isWeb) {
            return AsyncStorage.getItem(key);
        }
        return SecureStore.getItemAsync(key);
    },

    async setItem(key: string, value: string): Promise<void> {
        if (isWeb) {
            await AsyncStorage.setItem(key, value);
            return;
        }
        await SecureStore.setItemAsync(key, value);
    },

    async removeItem(key: string): Promise<void> {
        if (isWeb) {
            await AsyncStorage.removeItem(key);
            return;
        }
        await SecureStore.deleteItemAsync(key);
    },
};

/**
 * Wrapper around AsyncStorage for non-sensitive app preferences
 * such as selected language, active farm year, and UI state.
 */
export const appStorage = {
    async getItem(key: string): Promise<string | null> {
        return AsyncStorage.getItem(key);
    },

    async setItem(key: string, value: string): Promise<void> {
        await AsyncStorage.setItem(key, value);
    },

    async removeItem(key: string): Promise<void> {
        await AsyncStorage.removeItem(key);
    },

    async getJson<T>(key: string): Promise<T | null> {
        const raw = await AsyncStorage.getItem(key);
        if (!raw) {
            return null;
        }
        try {
            return JSON.parse(raw) as T;
        } catch {
            return null;
        }
    },

    async setJson<T>(key: string, value: T): Promise<void> {
        await AsyncStorage.setItem(key, JSON.stringify(value));
    },
};
