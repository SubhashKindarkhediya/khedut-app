export const API_ENDPOINTS = {
    AUTH: {
        SEND_OTP: "/auth/sendOtp",
        VERIFY_OTP: "/auth/verifyOtp",
        REFRESH_TOKEN: "/auth/refreshToken",
        ME: "/auth/me",
    },
    USER: {
        BASE: "/user",
        BY_ID: (id: string) => `/user/${id}`,
    },
    LOCATION: {
        PINCODE: (pincode: string) => `/location/pincode/${pincode}`,
        SEARCH: "/location/search",
    },
    FARM_YEAR: {
        BASE: "/farmYear",
        PAGINATED: "/farmYear/paginatedRecords",
        BY_ID: (id: string) => `/farmYear/${id}`,
    },
} as const;
