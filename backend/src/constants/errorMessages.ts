export const ERROR_MESSAGES = {
    INTERNAL_SERVER_ERROR: "Internal server error",
    BAD_REQUEST: "Bad request",
    VALIDATION_ERROR: "Validation error",
    UNAUTHORIZED: "Unauthorized access",
    FORBIDDEN: "Forbidden: you do not have permission to perform this action",
    NOT_FOUND: "Resource not found",
    RECORD_NOT_FOUND: "Record not found",
    RECORD_ALREADY_EXISTS: "Record already exists",
    INVALID_ID: "Invalid identifier provided",
    INVALID_TOKEN: "Invalid or malformed authentication token",
    TOKEN_EXPIRED: "Authentication token has expired",
    TOO_MANY_REQUESTS: "Too many requests, please try again later",
    FILE_UPLOAD_ERROR: "File upload failed",
    INVALID_FILE_TYPE: "Unsupported file type",
} as const;

export const AUTH_ERROR_MESSAGES = {
    OTP_NOT_FOUND: "OTP not found or already used. Please request a new OTP",
    OTP_EXPIRED: "OTP has expired. Please request a new OTP",
    INVALID_OTP: "Invalid OTP entered",
    OTP_MAX_ATTEMPTS_EXCEEDED: "Maximum OTP verification attempts exceeded. Please request a new OTP",
    USER_INACTIVE: "Your account is inactive. Please contact support",
    INVALID_REFRESH_TOKEN: "Invalid or expired refresh token",
} as const;

export const USER_ERROR_MESSAGES = {
    NOT_FOUND: "User not found",
    ALREADY_EXISTS: "User with this phone number already exists",
    INACTIVE: "User account is inactive",
    FORBIDDEN: "You do not have permission to access this user",
} as const;

export const OTP_VERIFICATION_ERROR_MESSAGES = {
    NOT_FOUND: "OTP verification record not found",
} as const;

export const FARM_YEAR_ERROR_MESSAGES = {
    NOT_FOUND: "Farm year not found",
    ALREADY_EXISTS: "Farm year with this label already exists",
    FORBIDDEN: "You do not have permission to access this farm year",
} as const;

export const LOCATION_ERROR_MESSAGES = {
    PINCODE_NOT_FOUND: "No location details found for this pincode",
    LOOKUP_FAILED: "Unable to fetch pincode details at the moment",
} as const;

export const CONTACT_ERROR_MESSAGES = {
    NOT_FOUND: "Contact not found",
    ALREADY_EXISTS: "Contact with this phone number already exists",
    SELF_CONTACT_ALREADY_EXISTS: "Self contact already exists for this user",
    CANNOT_DELETE_SELF: "Self contact cannot be deleted",
    FORBIDDEN: "You do not have permission to access this contact",
    HAS_LINKED_RECORDS: "This contact has existing transactions or farm links; archive it instead of deleting",
} as const;

export const FARM_ERROR_MESSAGES = {
    NOT_FOUND: "Farm not found",
    ALREADY_EXISTS: "Farm with this name already exists",
    FORBIDDEN: "You do not have permission to access this farm",
    INVALID_FARM_YEAR: "Selected farm year not found or does not belong to you",
    HAS_LINKED_RECORDS: "This farm has existing crops, expenses, incomes, labour, or partner records; close it for the farm year instead of deleting",
} as const;

export const CROP_ERROR_MESSAGES = {
    NOT_FOUND: "Crop not found",
    FORBIDDEN: "You do not have permission to access this crop",
    INVALID_FARM: "Selected farm not found or does not belong to you",
    INVALID_FARM_YEAR: "Selected farm year not found or does not belong to you",
    INVALID_PARENT_CROP: "Selected main crop was not found on this farm",
    SEASON_REQUIRED: "At least one season must be selected",
    HAS_LINKED_RECORDS: "This crop has existing expenses, incomes, intercrops, or partner links; mark it Closed instead of deleting",
} as const;

export const USER_FARM_META_ERROR_MESSAGES = {
    NOT_FOUND: "Farm meta record not found",
    FORBIDDEN: "You do not have permission to access this farm meta record",
    DUPLICATE_ACTIVE: "An active or pending meta record already exists for this farm, year, contact, and type",
    INVALID_FARM: "Selected farm not found or does not belong to you",
    INVALID_FARM_YEAR: "Selected farm year not found or does not belong to you",
    INVALID_CONTACT: "Selected contact not found or does not belong to you",
    INVALID_MEMBER_USER: "Selected member user not found",
    INVALID_STATUS_TRANSITION: "Invalid meta status transition requested",
    INVALID_TRANSFER_TARGET: "Target farm or farm year must be different from source for transfer",
    NOTHING_TO_TRANSFER: "No active or accepted meta records found to transfer",
    CONTACT_OR_SELF_REQUIRED: "Either contactId/contactName or isSelfMeta is required",
    SHARE_TOTAL_EXCEEDS_100: "Combined partner share percentage cannot exceed 100%",
    INVALID_AREA_ALLOCATION: "Allocated area must be greater than 0 and cannot exceed total farm area",
    AREA_EXCEEDS_FARM_TOTAL: "Total leased or exclusively allocated area cannot exceed total farm area",
    INVALID_CROP: "One or more selected crops were not found on this farm",
} as const;

export const AUDIT_LOG_ERROR_MESSAGES = {
    NOT_FOUND: "Audit log record not found",
    FORBIDDEN: "You do not have permission to access this audit log",
} as const;

export const EXPENSE_ERROR_MESSAGES = {
    NOT_FOUND: "Expense not found",
    FORBIDDEN: "You do not have permission to access this expense",
    INVALID_FARM: "Selected farm not found or does not belong to you",
    INVALID_FARM_YEAR: "Selected farm year not found or does not belong to you",
    INVALID_CROP: "One or more selected crops were not found or do not belong to you",
    CROP_YEAR_MISMATCH: "All selected crops for a single expense must belong to the same farm year",
    CROPS_REQUIRED: "At least one crop or allocation is required for crop-level expense",
    ALLOCATION_SUM_MISMATCH: "Sum of crop allocation amounts must equal the expense total amount",
    DUPLICATE_CROP_ALLOCATION: "Duplicate crop entries are not allowed in expense allocations",
    TOTAL_AMOUNT_REQUIRED: "Either totalAmount or both qty and rate must be provided",
    PAID_EXCEEDS_TOTAL: "Paid amount cannot exceed total expense amount",
    TOTAL_BELOW_PAID: "Total amount cannot be reduced below the already paid amount",
    SHOP_REQUIRED_FOR_CREDIT: "Shop contact is required for credit or partially paid purchase expenses",
    INVALID_CONTACT: "Selected contact not found or does not belong to you",
    SYSTEM_MANAGED_IMMUTABLE: "System-managed expenses created by labour or lease must be edited or deleted from their source module",
    SHARE_OVERRIDES_MUST_TOTAL_100: "Partner share overrides on an expense must total 100%",
} as const;

export const PAYMENT_ERROR_MESSAGES = {
    NOT_FOUND: "Payment record not found",
    FORBIDDEN: "You do not have permission to access this payment",
    TARGET_NOT_FOUND: "Referenced target record not found or does not belong to you",
    UNSUPPORTED_TARGET_TYPE: "Payments for this target type are not enabled yet",
    EXCEEDS_PENDING: "Payment amount cannot exceed remaining pending balance",
    INVALID_AMOUNT: "Payment amount must be greater than zero",
    INVALID_CONTACT: "Selected partner or counterparty contact not found or does not belong to you",
} as const;

export const INCOME_ERROR_MESSAGES = {
    NOT_FOUND: "Income not found",
    FORBIDDEN: "You do not have permission to access this income",
    INVALID_FARM: "Selected farm not found or does not belong to you",
    INVALID_FARM_YEAR: "Selected farm year not found or does not belong to you",
    INVALID_CROP: "One or more selected crops were not found or do not belong to you",
    CROP_YEAR_MISMATCH: "All selected crops for a single income must belong to the same farm year",
    CROPS_REQUIRED: "At least one crop or allocation is required for crop-level income",
    ALLOCATION_SUM_MISMATCH: "Sum of crop allocation amounts must equal the income total amount",
    DUPLICATE_CROP_ALLOCATION: "Duplicate crop entries are not allowed in income allocations",
    TOTAL_AMOUNT_REQUIRED: "Either totalAmount or both qty and rate must be provided",
    RECEIVED_EXCEEDS_TOTAL: "Received amount cannot exceed total income amount",
    TOTAL_BELOW_RECEIVED: "Total amount cannot be reduced below the already received amount",
    BUYER_REQUIRED_FOR_CREDIT: "Buyer contact is required for credit or partially received crop sale incomes",
    INVALID_CONTACT: "Selected buyer contact not found or does not belong to you",
    SHARE_OVERRIDES_MUST_TOTAL_100: "Partner share overrides on an income must total 100%",
} as const;

export const LABOUR_ERROR_MESSAGES = {
    NOT_FOUND: "Labour entry not found",
    FORBIDDEN: "You do not have permission to access this labour entry",
    INVALID_FARM: "Selected farm not found or does not belong to you",
    INVALID_FARM_YEAR: "Selected farm year not found or does not belong to you",
    INVALID_CROP: "One or more selected crops were not found or do not belong to you",
    CROP_YEAR_MISMATCH: "All selected crops for a single labour entry must belong to the same farm year",
    CROPS_REQUIRED: "At least one crop or allocation is required for crop-level labour entry",
    ALLOCATION_SUM_MISMATCH: "Sum of crop allocation amounts must equal the labour total amount",
    DUPLICATE_CROP_ALLOCATION: "Duplicate crop entries are not allowed in labour allocations",
    TOTAL_AMOUNT_REQUIRED: "Either totalAmount or (workerCount, days, and rate) must be provided",
    PAID_EXCEEDS_TOTAL: "Paid amount cannot exceed total labour amount",
    TOTAL_BELOW_PAID: "Total amount cannot be reduced below the already paid amount",
    WORKER_REQUIRED_FOR_CREDIT: "Worker or mukadam contact is required when wages are unpaid or partially paid",
    INVALID_CONTACT: "Selected worker contact not found or does not belong to you",
    SHARE_OVERRIDES_MUST_TOTAL_100: "Partner share overrides on a labour entry must total 100%",
} as const;

export const SETTLEMENT_ERROR_MESSAGES = {
    NOT_FOUND: "Settlement record not found",
    FORBIDDEN: "You do not have permission to access this settlement",
    INVALID_FARM: "Selected farm not found or does not belong to you",
    INVALID_FARM_YEAR: "Selected farm year not found or does not belong to you",
    INVALID_CROP: "Selected crop not found or does not match farm/farm year",
    INVALID_CONTACT: "Selected partner contact not found or does not belong to you",
    SAME_PARTNER_NOT_ALLOWED: "From contact and To contact cannot be the same",
    SHARES_MUST_TOTAL_100: "Active partner expense shares and income shares must each total 100%",
    LEASE_META_NOT_FOUND: "No active lease record with rent found for this farm and year",
    LEASE_CROPS_NOT_FOUND: "No active crops found on this farm and year to allocate land rent",
} as const;

export const REPORT_ERROR_MESSAGES = {
    INVALID_FARM_YEAR: "Selected farm year not found or does not belong to you",
    INVALID_FARM: "Selected farm not found or does not belong to you",
    INVALID_CROP: "Selected crop not found or does not belong to you",
    INVALID_CONTACT: "Selected contact not found or does not belong to you",
} as const;

export const EQUIPMENT_ERROR_MESSAGES = {
    NOT_FOUND: "Equipment not found",
    ALREADY_EXISTS: "An equipment with this name already exists",
    FORBIDDEN: "You do not have permission to access this equipment",
    HAS_LINKED_RECORDS: "Cannot delete equipment because driver, partner, or rate records exist. Deactivate it instead.",
} as const;

export const USER_EQUIPMENT_META_ERROR_MESSAGES = {
    NOT_FOUND: "Equipment meta record not found",
    FORBIDDEN: "You do not have permission to access this equipment meta record",
    INVALID_EQUIPMENT: "Selected equipment not found or does not belong to you",
    INVALID_FARM_YEAR: "Selected farm year not found or does not belong to you",
    INVALID_CONTACT: "Selected contact not found or does not belong to you",
    CONTACT_REQUIRED: "Driver or partner contact details are required",
    RATE_CARD_REQUIRED: "Billing unit and default rate are required for rate card",
    DUPLICATE_ACTIVE: "An active record already exists for this equipment",
    SHARE_TOTAL_EXCEEDS_100: "Total partner shares on an equipment cannot exceed 100%",
} as const;

export const EQUIPMENT_RENTAL_ERROR_MESSAGES = {
    NOT_FOUND: "Equipment rental entry not found",
    FORBIDDEN: "You do not have permission to access this equipment rental entry",
    INVALID_EQUIPMENT: "Selected equipment not found or does not belong to you",
    INVALID_ATTACHED_EQUIPMENT: "Selected attached equipment not found or does not belong to you",
    SAME_ATTACHED_EQUIPMENT: "Attached equipment cannot be the same as the primary equipment",
    INVALID_FARM_YEAR: "Selected farm year not found or does not belong to you",
    INVALID_PARTY_CONTACT: "Selected party contact not found or does not belong to you",
    INVALID_DRIVER_CONTACT: "Selected driver contact not found or does not belong to you",
    PARTY_REQUIRED: "Party contact details are required for equipment rental",
    TOTAL_AMOUNT_REQUIRED: "Either totalAmount or (qty/duration and rate) must be provided",
    RECEIVED_EXCEEDS_TOTAL: "Received amount cannot exceed total rental amount",
    TOTAL_BELOW_RECEIVED: "Total amount cannot be reduced below the already received amount",
    SHARE_OVERRIDES_MUST_TOTAL_100: "Partner share overrides on a rental entry must total 100%",
} as const;

export const EQUIPMENT_EXPENSE_ERROR_MESSAGES = {
    NOT_FOUND: "Equipment expense entry not found",
    FORBIDDEN: "You do not have permission to access this equipment expense entry",
    INVALID_EQUIPMENT: "Selected equipment not found or does not belong to you",
    INVALID_FARM_YEAR: "Selected farm year not found or does not belong to you",
    INVALID_CONTACT: "Selected vendor/driver contact not found or does not belong to you",
    DRIVER_REQUIRED_FOR_SALARY: "Driver contact is required for driver salary expense",
    TOTAL_AMOUNT_REQUIRED: "Either totalAmount or (qty and rate) must be provided",
    PAID_EXCEEDS_TOTAL: "Paid amount cannot exceed total expense amount",
    TOTAL_BELOW_PAID: "Total amount cannot be reduced below the already paid amount",
    CONTACT_REQUIRED_FOR_CREDIT: "Contact is required when equipment expense is unpaid or partially paid",
} as const;

export const EQUIPMENT_REPORT_ERROR_MESSAGES = {
    INVALID_FARM_YEAR: "Selected farm year not found or does not belong to you",
    INVALID_EQUIPMENT: "Selected equipment not found or does not belong to you",
    INVALID_CONTACT: "Selected contact not found or does not belong to you",
} as const;

export const MANDI_ERROR_MESSAGES = {
    YARD_NOT_FOUND: "Mandi yard not found",
    COMMODITY_NOT_FOUND: "Commodity not found",
    API_KEY_MISSING: "DATA_GOV_IN_API_KEY is not configured on the server",
    SYNC_ALREADY_RUNNING: "A mandi price sync job is already running",
    SYNC_FAILED: "Failed to sync mandi price records from external provider",
    INVALID_DATE_RANGE: "fromDate cannot be later than toDate",
} as const;
