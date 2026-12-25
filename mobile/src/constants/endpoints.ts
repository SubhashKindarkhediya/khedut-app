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
    CONTACT: {
        BASE: "/contact",
        PAGINATED: "/contact/paginatedRecords",
        BY_ID: (id: string) => `/contact/${id}`,
    },
    FARM: {
        BASE: "/farm",
        PAGINATED: "/farm/paginatedRecords",
        YEAR_STATUS: (id: string) => `/farm/${id}/yearStatus`,
        BY_ID: (id: string) => `/farm/${id}`,
    },
    CROP: {
        BASE: "/crop",
        PAGINATED: "/crop/paginatedRecords",
        BY_ID: (id: string) => `/crop/${id}`,
    },
    EXPENSE: {
        BASE: "/expense",
        PAGINATED: "/expense/paginatedRecords",
        BY_ID: (id: string) => `/expense/${id}`,
    },
    INCOME: {
        BASE: "/income",
        PAGINATED: "/income/paginatedRecords",
        BY_ID: (id: string) => `/income/${id}`,
    },
    LABOUR: {
        BASE: "/labour",
        PAGINATED: "/labour/paginatedRecords",
        BY_ID: (id: string) => `/labour/${id}`,
    },
    SETTLEMENT: {
        BASE: "/settlement",
        PAGINATED: "/settlement/paginatedRecords",
        CALCULATE: "/settlement/calculate",
        SYNC_LEASE_RENT: "/settlement/syncLeaseRent",
        BY_ID: (id: string) => `/settlement/${id}`,
    },
    PAYMENT: {
        BASE: "/payment",
        PAGINATED: "/payment/paginatedRecords",
        BY_ID: (id: string) => `/payment/${id}`,
    },
    USER_FARM_META: {
        BASE: "/userFarmMeta",
        PAGINATED: "/userFarmMeta/paginatedRecords",
        CONTEXT: "/userFarmMeta/context",
        TRANSFER: "/userFarmMeta/transfer",
        CARRY_FORWARD_YEAR: "/userFarmMeta/carryForwardYear",
        STATUS: (id: string) => `/userFarmMeta/${id}/status`,
        BY_ID: (id: string) => `/userFarmMeta/${id}`,
    },
    REPORT: {
        DASHBOARD: "/report/dashboard",
        CROP_PROFIT_LOSS: "/report/cropProfitLoss",
        EXPENSE_BREAKDOWN: "/report/expenseBreakdown",
        PENDING_DUES: "/report/pendingDues",
        PARTY_LEDGER: "/report/partyLedger",
    },
    UPLOAD: {
        IMAGE: "/upload/image",
    },
} as const;
