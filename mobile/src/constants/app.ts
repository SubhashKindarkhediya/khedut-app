export enum APP_LANGUAGE {
    GU = "gu",
    HI = "hi",
    EN = "en",
}

export enum COMMON_STATUS {
    ACTIVE = "ACTIVE",
    INACTIVE = "INACTIVE",
}

export enum USER_TYPE {
    FARMER = "FARMER",
    ADMIN = "ADMIN",
    SUB_ADMIN = "SUB_ADMIN",
}

export enum OTP_PURPOSE {
    LOGIN = "LOGIN",
    VERIFY_PHONE = "VERIFY_PHONE",
}

export enum FARM_YEAR_STATUS {
    OPEN = "OPEN",
    CLOSED = "CLOSED",
}

export enum SEASON_TYPE {
    KHARIF = "KHARIF",
    RABI = "RABI",
    SUMMER = "SUMMER",
    YEARLONG = "YEARLONG",
}

export enum LAND_TYPE {
    OWNED = "OWNED",
    LEASED = "LEASED",
    PARTNERSHIP = "PARTNERSHIP",
}

export enum AREA_UNIT {
    VIGHA = "VIGHA",
    ACRE = "ACRE",
    HECTARE = "HECTARE",
}

export enum PAYMENT_MODE {
    CASH = "CASH",
    UPI = "UPI",
    BANK = "BANK",
    CREDIT = "CREDIT",
    MIXED = "MIXED",
}

export const LANGUAGE_OPTIONS: ReadonlyArray<{
    code: APP_LANGUAGE;
    nativeLabel: string;
    shortLabel: string;
}> = [
    { code: APP_LANGUAGE.GU, nativeLabel: "ગુજરાતી", shortLabel: "ગુજ" },
    { code: APP_LANGUAGE.HI, nativeLabel: "हिन्दी", shortLabel: "हिं" },
    { code: APP_LANGUAGE.EN, nativeLabel: "English", shortLabel: "EN" },
];

export const DEFAULT_COUNTRY_CODE = "+91";
