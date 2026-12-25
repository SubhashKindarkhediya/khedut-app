export const PAGINATION = {
    DEFAULT_PAGE: 1,
    DEFAULT_LIMIT: 10,
    MAX_LIMIT: 100,
} as const;

export const PAGINATION_ORDER: [string, "ASC" | "DESC"][] = [["createdAt", "DESC"]];

export const HTTP_STATUS = {
    OK: 200,
    CREATED: 201,
    NO_CONTENT: 204,
    BAD_REQUEST: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    CONFLICT: 409,
    UNPROCESSABLE_ENTITY: 422,
    TOO_MANY_REQUESTS: 429,
    INTERNAL_SERVER_ERROR: 500,
} as const;

export enum RECORD_STATUS {
    ACTIVE = "ACTIVE",
    INACTIVE = "INACTIVE",
    PENDING = "PENDING",
    ARCHIVED = "ARCHIVED",
}

export enum COMMON_STATUS {
    ACTIVE = "ACTIVE",
    INACTIVE = "INACTIVE",
    PENDING = "PENDING",
}

export enum APP_LANGUAGE {
    GU = "gu",
    HI = "hi",
    EN = "en",
}

export enum OTP_PURPOSE {
    LOGIN = "LOGIN",
    CHANGE_PHONE = "CHANGE_PHONE",
}

export enum USER_TYPE {
    FARMER = "FARMER",
    ADMIN = "ADMIN",
    SUB_ADMIN = "SUB_ADMIN",
}

export enum TOKEN_TYPE {
    ACCESS = "ACCESS",
    REFRESH = "REFRESH",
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

export enum CONTACT_TYPE {
    PARTNER = "PARTNER",
    LANDOWNER = "LANDOWNER",
    TENANT = "TENANT",
    SHOP = "SHOP",
    BUYER = "BUYER",
    WORKER = "WORKER",
    OTHER = "OTHER",
}

export enum LAND_TYPE {
    OWN = "OWN",
    LEASED = "LEASED",
    SHARECROP = "SHARECROP",
}

export enum AREA_UNIT {
    VIGHA = "VIGHA",
    ACRE = "ACRE",
    HECTARE = "HECTARE",
    GUNTHA = "GUNTHA",
}

export enum CROP_TYPE {
    GROUNDNUT = "GROUNDNUT",
    COTTON = "COTTON",
    WHEAT = "WHEAT",
    CUMIN = "CUMIN",
    CASTOR = "CASTOR",
    SESAME = "SESAME",
    ONION = "ONION",
    GRAM = "GRAM",
    MANGO = "MANGO",
    SUGARCANE = "SUGARCANE",
    TUVER = "TUVER",
    BAJRA = "BAJRA",
    SOYBEAN = "SOYBEAN",
    FODDER = "FODDER",
    OTHER = "OTHER",
}

export enum CROP_STATUS {
    ACTIVE = "ACTIVE",
    HARVESTED = "HARVESTED",
    CLOSED = "CLOSED",
}

export enum META_MEMBER_TYPE {
    OWNER = "OWNER",
    PARTNER = "PARTNER",
    LANDOWNER = "LANDOWNER",
    TENANT = "TENANT",
    MANAGER = "MANAGER",
}

export enum META_APPROVAL_STATUS {
    PENDING = "PENDING",
    ACCEPTED = "ACCEPTED",
    REJECTED = "REJECTED",
    LEFT = "LEFT",
    SUSPENDED = "SUSPENDED",
}

export enum META_RECORD_TYPE {
    MEMBERSHIP = "MEMBERSHIP",
    LEASE = "LEASE",
    SELF_DEFAULT = "SELF_DEFAULT",
}

export enum LEASE_INSTALLMENT_STATUS {
    PENDING = "PENDING",
    PARTIAL = "PARTIAL",
    PAID = "PAID",
}

export enum AUDIT_ENTITY_TYPE {
    USER = "USER",
    FARM_YEAR = "FARM_YEAR",
    CONTACT = "CONTACT",
    FARM = "FARM",
    CROP = "CROP",
    USER_FARM_META = "USER_FARM_META",
    EXPENSE = "EXPENSE",
    INCOME = "INCOME",
    PAYMENT = "PAYMENT",
    LABOUR = "LABOUR",
    SETTLEMENT = "SETTLEMENT",
}

export enum AUDIT_ACTION {
    CREATE = "CREATE",
    UPDATE = "UPDATE",
    DELETE = "DELETE",
    RESTORE = "RESTORE",
    STATUS_CHANGE = "STATUS_CHANGE",
    TRANSFER = "TRANSFER",
    SETTLE = "SETTLE",
}

export enum EXPENSE_KIND {
    PURCHASE = "PURCHASE",
    OTHER = "OTHER",
}

export enum EXPENSE_CATEGORY {
    SEED = "SEED",
    FERTILIZER = "FERTILIZER",
    PESTICIDE = "PESTICIDE",
    EQUIPMENT = "EQUIPMENT",
    LABOUR = "LABOUR",
    DIESEL = "DIESEL",
    RENT = "RENT",
    ELECTRICITY = "ELECTRICITY",
    LAND_RENT = "LAND_RENT",
    TRANSPORT = "TRANSPORT",
    OTHER = "OTHER",
}

export enum EXPENSE_ALLOCATION_SCOPE {
    SINGLE_CROP = "SINGLE_CROP",
    MULTI_CROP = "MULTI_CROP",
    GENERAL = "GENERAL",
}

export enum EXPENSE_SPLIT_MODE {
    FULL = "FULL",
    PROPORTIONAL_AREA = "PROPORTIONAL_AREA",
    EQUAL = "EQUAL",
    CUSTOM = "CUSTOM",
    NONE = "NONE",
}

export enum ITEM_UNIT {
    KG = "KG",
    GRAM = "GRAM",
    MAN = "MAN",
    QUINTAL = "QUINTAL",
    TON = "TON",
    BAG = "BAG",
    PIECE = "PIECE",
    LITRE = "LITRE",
    ML = "ML",
    HOUR = "HOUR",
    DAY = "DAY",
    VIGHA = "VIGHA",
    ACRE = "ACRE",
    OTHER = "OTHER",
}

export enum PAYMENT_STATUS {
    UNPAID = "UNPAID",
    PARTIAL = "PARTIAL",
    PAID = "PAID",
}

export enum ENTRY_SOURCE {
    MANUAL = "MANUAL",
    VOICE = "VOICE",
    AI_PHOTO = "AI_PHOTO",
    SYSTEM = "SYSTEM",
}

export enum EXPENSE_REF_TYPE {
    LABOUR = "LABOUR",
    LEASE = "LEASE",
}

export enum PAYMENT_DIRECTION {
    OUT = "OUT",
    IN = "IN",
}

export enum PAYMENT_TARGET_TYPE {
    EXPENSE = "EXPENSE",
    INCOME = "INCOME",
    LABOUR_ENTRY = "LABOUR_ENTRY",
    LEASE_INSTALLMENT = "LEASE_INSTALLMENT",
}

export enum PAYMENT_MODE {
    CASH = "CASH",
    UPI = "UPI",
    BANK = "BANK",
    CHEQUE = "CHEQUE",
}

export enum INCOME_KIND {
    CROP_SALE = "CROP_SALE",
    OTHER = "OTHER",
}

export enum INCOME_CATEGORY {
    CROP_SALE = "CROP_SALE",
    BY_PRODUCT = "BY_PRODUCT",
    GOVT_SUBSIDY = "GOVT_SUBSIDY",
    INSURANCE = "INSURANCE",
    RENT_OUT = "RENT_OUT",
    OTHER = "OTHER",
}

export enum WAGE_TYPE {
    DAILY = "DAILY",
    CONTRACT = "CONTRACT",
    MONTHLY = "MONTHLY",
}

export const ENVIRONMENTS = {
    DEVELOPMENT: "DEVELOPMENT",
    STAGING: "STAGING",
    PRODUCTION: "PRODUCTION",
    TEST: "TEST",
} as const;
