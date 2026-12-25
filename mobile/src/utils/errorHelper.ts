import axios from "axios";
import { ENV } from "../configs/env";
import type { IApiErrorResponse } from "../types/commonType";

/**
 * Extracts a clean, user-readable message from Axios / API / unknown errors.
 */
export const extractApiErrorMessage = (error: unknown, fallback = "Something went wrong"): string => {
    if (axios.isAxiosError<IApiErrorResponse>(error)) {
        const apiMessage = error.response?.data?.message;
        if (typeof apiMessage === "string" && apiMessage.trim().length > 0) {
            return apiMessage;
        }
        if (error.code === "ECONNABORTED") {
            return "Request timed out. Please try again.";
        }
        if (!error.response) {
            return __DEV__ ? `Cannot reach server (${ENV.API_URL}). Check Wi-Fi and backend server.` : "Cannot reach server. Check Wi-Fi and backend server.";
        }
    }

    if (error instanceof Error && error.message.trim().length > 0) {
        return error.message;
    }

    return fallback;
};

/**
 * Recursively finds the first string error message inside React Hook Form FieldErrors.
 */
export const extractFirstFormError = (errorsObj: unknown): string | null => {
    if (!errorsObj || typeof errorsObj !== "object") {
        return null;
    }
    const record = errorsObj as Record<string, unknown>;
    if (typeof record.message === "string" && record.message.trim().length > 0) {
        return record.message.trim();
    }
    for (const value of Object.values(record)) {
        const nested = extractFirstFormError(value);
        if (nested) {
            return nested;
        }
    }
    return null;
};
