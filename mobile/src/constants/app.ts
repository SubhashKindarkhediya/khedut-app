export enum APP_LANGUAGE {
    GU = "gu",
    HI = "hi",
    EN = "en",
}

export enum COMMON_STATUS {
    ACTIVE = "ACTIVE",
    INACTIVE = "INACTIVE",
    PENDING = "PENDING",
}

export enum USER_TYPE {
    FARMER = "FARMER",
    ADMIN = "ADMIN",
    SUB_ADMIN = "SUB_ADMIN",
}

export enum OTP_PURPOSE {
    LOGIN = "LOGIN",
    CHANGE_PHONE = "CHANGE_PHONE",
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
    DRIVER = "DRIVER",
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

export enum META_RECORD_TYPE {
    MEMBERSHIP = "MEMBERSHIP",
    LEASE = "LEASE",
    SELF_DEFAULT = "SELF_DEFAULT",
}

export enum META_APPROVAL_STATUS {
    PENDING = "PENDING",
    ACCEPTED = "ACCEPTED",
    REJECTED = "REJECTED",
    LEFT = "LEFT",
    SUSPENDED = "SUSPENDED",
}

export enum LEASE_INSTALLMENT_STATUS {
    PENDING = "PENDING",
    PARTIAL = "PARTIAL",
    PAID = "PAID",
}

export enum PAYMENT_MODE {
    CASH = "CASH",
    UPI = "UPI",
    BANK = "BANK",
    CHEQUE = "CHEQUE",
}

export enum PAYMENT_STATUS {
    UNPAID = "UNPAID",
    PARTIAL = "PARTIAL",
    PAID = "PAID",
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
    EQUIPMENT_RENTAL = "EQUIPMENT_RENTAL",
    EQUIPMENT_EXPENSE = "EQUIPMENT_EXPENSE",
    EQUIPMENT_DRIVER = "EQUIPMENT_DRIVER",
}

export enum EXPENSE_KIND {
    PURCHASE = "PURCHASE",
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

export enum EXPENSE_REF_TYPE {
    LABOUR = "LABOUR",
    LEASE = "LEASE",
}

export enum ENTRY_SOURCE {
    MANUAL = "MANUAL",
    VOICE = "VOICE",
    AI_PHOTO = "AI_PHOTO",
    SYSTEM = "SYSTEM",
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

export const PARTNER_INPUT_EXPENSE_CATEGORIES: ReadonlyArray<EXPENSE_CATEGORY> = [
    EXPENSE_CATEGORY.SEED,
    EXPENSE_CATEGORY.FERTILIZER,
    EXPENSE_CATEGORY.PESTICIDE,
    EXPENSE_CATEGORY.DIESEL,
    EXPENSE_CATEGORY.ELECTRICITY,
    EXPENSE_CATEGORY.EQUIPMENT,
    EXPENSE_CATEGORY.TRANSPORT,
    EXPENSE_CATEGORY.RENT,
    EXPENSE_CATEGORY.OTHER,
];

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

export enum EQUIPMENT_CATEGORY {
    TRACTOR = "TRACTOR",
    ROTAVATOR = "ROTAVATOR",
    THRESHER = "THRESHER",
    HARVESTER = "HARVESTER",
    TROLLEY = "TROLLEY",
    CULTIVATOR = "CULTIVATOR",
    SEED_DRILL = "SEED_DRILL",
    BULLOCK = "BULLOCK",
    OTHER = "OTHER",
}

export enum RENTAL_BILLING_UNIT {
    HOUR = "HOUR",
    VIGHA = "VIGHA",
    ACRE = "ACRE",
    DAY = "DAY",
    TRIP = "TRIP",
    PIECE = "PIECE",
    FIXED = "FIXED",
}

export enum DRIVER_FEE_TYPE {
    NONE = "NONE",
    PERCENT = "PERCENT",
    FIXED_PER_UNIT = "FIXED_PER_UNIT",
    FIXED_PER_TRIP = "FIXED_PER_TRIP",
    MONTHLY_SALARY = "MONTHLY_SALARY",
    DAILY_WAGE = "DAILY_WAGE",
}

export enum RENTAL_DRIVER_FEE_TYPE {
    NONE = "NONE",
    PERCENT = "PERCENT",
    FIXED_PER_UNIT = "FIXED_PER_UNIT",
    FIXED_PER_TRIP = "FIXED_PER_TRIP",
}

export enum EQUIPMENT_META_TYPE {
    DRIVER = "DRIVER",
    PARTNER = "PARTNER",
    RATE_CARD = "RATE_CARD",
}

export enum EQUIPMENT_EXPENSE_CATEGORY {
    DIESEL = "DIESEL",
    REPAIR = "REPAIR",
    SERVICE = "SERVICE",
    PARTS = "PARTS",
    TYRE = "TYRE",
    INSURANCE = "INSURANCE",
    DRIVER_SALARY = "DRIVER_SALARY",
    OTHER = "OTHER",
}

export enum MANDI_PRICE_UNIT {
    MAN = "MAN",
    QUINTAL = "QUINTAL",
}

export enum MANDI_SORT_BY {
    MODAL_PRICE = "modalPrice",
    MIN_PRICE = "minPrice",
    MAX_PRICE = "maxPrice",
    MARKET_NAME = "marketName",
}

export enum MANDI_SORT_ORDER {
    ASC = "ASC",
    DESC = "DESC",
}

export const BHAG_SHARE_PRESETS: ReadonlyArray<{ key: string; pct: number }> = [
    { key: "bhag2", pct: 50 },
    { key: "bhag3", pct: 33.33 },
    { key: "bhag4", pct: 25 },
    { key: "bhag5", pct: 20 },
];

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
