import Constants from "expo-constants";
import { Platform } from "react-native";

const DEFAULT_FALLBACK_URL = Platform.select({
    android: "http://10.0.2.2:5000/api/v1",
    ios: "http://localhost:5000/api/v1",
    default: "http://localhost:5000/api/v1",
});

const PRIVATE_IP_URL_REGEX = /^https?:\/\/(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.|localhost|127\.0\.0\.1)/i;

const resolveApiUrl = (): string => {
    const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim();

    if (__DEV__ && Platform.OS !== "web" && (!envUrl || PRIVATE_IP_URL_REGEX.test(envUrl))) {
        const hostUri = Constants.expoConfig?.hostUri;
        const metroHost = hostUri?.split(":")[0]?.trim();
        if (metroHost && metroHost !== "localhost" && metroHost !== "127.0.0.1") {
            return `http://${metroHost}:5000/api/v1`;
        }
    }

    return envUrl || DEFAULT_FALLBACK_URL || "http://localhost:5000/api/v1";
};

const resolvedApiUrl = resolveApiUrl();

export const ENV = {
    API_URL: resolvedApiUrl,
    SERVER_ORIGIN: resolvedApiUrl.replace(/\/api\/v\d+\/?$/, ""),
    APP_NAME: process.env.EXPO_PUBLIC_APP_NAME || "KhedutApp",
    DEFAULT_LANGUAGE: (process.env.EXPO_PUBLIC_DEFAULT_LANGUAGE || "gu") as "gu" | "hi" | "en",
} as const;

export const resolveServerFileUrl = (pathOrUrl?: string | null): string | null => {
    if (!pathOrUrl) {
        return null;
    }
    const trimmed = pathOrUrl.trim();
    if (!trimmed) {
        return null;
    }
    if (/^(https?:|file:|content:|data:)/i.test(trimmed)) {
        return trimmed;
    }
    const normalizedPath = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
    return `${ENV.SERVER_ORIGIN}${normalizedPath}`;
};
