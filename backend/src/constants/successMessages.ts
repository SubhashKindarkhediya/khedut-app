export const SUCCESS_MESSAGES = {
    HEALTH_CHECK_OK: "Server is running smoothly",
    FETCHED_SUCCESSFULLY: "Records fetched successfully",
    FETCHED_SINGLE_SUCCESSFULLY: "Record fetched successfully",
    CREATED_SUCCESSFULLY: "Record created successfully",
    UPDATED_SUCCESSFULLY: "Record updated successfully",
    DELETED_SUCCESSFULLY: "Record deleted successfully",
} as const;

export const AUTH_SUCCESS_MESSAGES = {
    OTP_SENT: "OTP sent successfully",
    OTP_VERIFIED: "OTP verified successfully",
    TOKEN_REFRESHED: "Token refreshed successfully",
    PROFILE_FETCHED: "Profile fetched successfully",
} as const;

export const USER_SUCCESS_MESSAGES = {
    CREATED: "User created successfully",
    FETCHED: "Users fetched successfully",
    FETCHED_SINGLE: "User fetched successfully",
    UPDATED: "User updated successfully",
    DELETED: "User deleted successfully",
} as const;

export const OTP_VERIFICATION_SUCCESS_MESSAGES = {
    CREATED: "OTP verification record created successfully",
    FETCHED: "OTP verification records fetched successfully",
    FETCHED_SINGLE: "OTP verification record fetched successfully",
    UPDATED: "OTP verification record updated successfully",
    DELETED: "OTP verification record deleted successfully",
} as const;

export const FARM_YEAR_SUCCESS_MESSAGES = {
    CREATED: "Farm year created successfully",
    FETCHED: "Farm years fetched successfully",
    FETCHED_SINGLE: "Farm year fetched successfully",
    UPDATED: "Farm year updated successfully",
    DELETED: "Farm year deleted successfully",
} as const;

export const LOCATION_SUCCESS_MESSAGES = {
    PINCODE_FETCHED: "Pincode details fetched successfully",
    OFFICES_SEARCHED: "Post offices fetched successfully",
} as const;

export const CONTACT_SUCCESS_MESSAGES = {
    CREATED: "Contact created successfully",
    FETCHED: "Contacts fetched successfully",
    FETCHED_SINGLE: "Contact fetched successfully",
    UPDATED: "Contact updated successfully",
    DELETED: "Contact deleted successfully",
} as const;

export const FARM_SUCCESS_MESSAGES = {
    CREATED: "Farm created successfully",
    FETCHED: "Farms fetched successfully",
    FETCHED_SINGLE: "Farm fetched successfully",
    UPDATED: "Farm updated successfully",
    YEAR_STATUS_UPDATED: "Farm year visibility updated successfully",
    DELETED: "Farm deleted successfully",
} as const;

export const CROP_SUCCESS_MESSAGES = {
    CREATED: "Crop created successfully",
    FETCHED: "Crops fetched successfully",
    FETCHED_SINGLE: "Crop fetched successfully",
    UPDATED: "Crop updated successfully",
    DELETED: "Crop deleted successfully",
} as const;

export const USER_FARM_META_SUCCESS_MESSAGES = {
    CREATED: "Farm meta created successfully",
    FETCHED: "Farm meta records fetched successfully",
    FETCHED_SINGLE: "Farm meta record fetched successfully",
    CONTEXT_FETCHED: "Farm meta context fetched successfully",
    UPDATED: "Farm meta updated successfully",
    STATUS_UPDATED: "Farm meta status updated successfully",
    TRANSFERRED: "Farm meta records transferred successfully",
    CARRIED_FORWARD: "Farm year setup completed successfully",
    DELETED: "Farm meta deleted successfully",
} as const;

export const AUDIT_LOG_SUCCESS_MESSAGES = {
    FETCHED: "Audit logs fetched successfully",
    FETCHED_SINGLE: "Audit log fetched successfully",
} as const;

export const EXPENSE_SUCCESS_MESSAGES = {
    CREATED: "Expense created successfully",
    FETCHED: "Expenses fetched successfully",
    FETCHED_SINGLE: "Expense fetched successfully",
    UPDATED: "Expense updated successfully",
    DELETED: "Expense deleted successfully",
} as const;

export const PAYMENT_SUCCESS_MESSAGES = {
    CREATED: "Payment recorded successfully",
    FETCHED: "Payments fetched successfully",
    FETCHED_SINGLE: "Payment fetched successfully",
    UPDATED: "Payment updated successfully",
    DELETED: "Payment deleted successfully",
} as const;

export const INCOME_SUCCESS_MESSAGES = {
    CREATED: "Income created successfully",
    FETCHED: "Incomes fetched successfully",
    FETCHED_SINGLE: "Income fetched successfully",
    UPDATED: "Income updated successfully",
    DELETED: "Income deleted successfully",
} as const;

export const LABOUR_SUCCESS_MESSAGES = {
    CREATED: "Labour entry created successfully",
    FETCHED: "Labour entries fetched successfully",
    FETCHED_SINGLE: "Labour entry fetched successfully",
    UPDATED: "Labour entry updated successfully",
    DELETED: "Labour entry deleted successfully",
} as const;

export const SETTLEMENT_SUCCESS_MESSAGES = {
    CREATED: "Settlement recorded successfully",
    FETCHED: "Settlements fetched successfully",
    FETCHED_SINGLE: "Settlement fetched successfully",
    UPDATED: "Settlement updated successfully",
    DELETED: "Settlement deleted successfully",
    CALCULATED: "Partner settlement calculated successfully",
    LEASE_SYNCED: "Lease land rent expense synced successfully",
} as const;

export const REPORT_SUCCESS_MESSAGES = {
    DASHBOARD_FETCHED: "Dashboard summary fetched successfully",
    CROP_PNL_FETCHED: "Crop profit and loss report fetched successfully",
    EXPENSE_BREAKDOWN_FETCHED: "Expense breakdown report fetched successfully",
    PENDING_DUES_FETCHED: "Pending dues report fetched successfully",
    PARTY_LEDGER_FETCHED: "Party ledger fetched successfully",
} as const;

export const EQUIPMENT_SUCCESS_MESSAGES = {
    CREATED: "Equipment created successfully",
    FETCHED: "Equipments fetched successfully",
    FETCHED_SINGLE: "Equipment fetched successfully",
    UPDATED: "Equipment updated successfully",
    DELETED: "Equipment deleted successfully",
} as const;

export const USER_EQUIPMENT_META_SUCCESS_MESSAGES = {
    CREATED: "Equipment meta record created successfully",
    FETCHED: "Equipment meta records fetched successfully",
    FETCHED_SINGLE: "Equipment meta record fetched successfully",
    CONTEXT_FETCHED: "Equipment context fetched successfully",
    UPDATED: "Equipment meta record updated successfully",
    DELETED: "Equipment meta record deleted successfully",
} as const;

export const EQUIPMENT_RENTAL_SUCCESS_MESSAGES = {
    CREATED: "Equipment rental entry created successfully",
    FETCHED: "Equipment rental entries fetched successfully",
    FETCHED_SINGLE: "Equipment rental entry fetched successfully",
    UPDATED: "Equipment rental entry updated successfully",
    DELETED: "Equipment rental entry deleted successfully",
} as const;

export const EQUIPMENT_EXPENSE_SUCCESS_MESSAGES = {
    CREATED: "Equipment expense entry created successfully",
    FETCHED: "Equipment expense entries fetched successfully",
    FETCHED_SINGLE: "Equipment expense entry fetched successfully",
    UPDATED: "Equipment expense entry updated successfully",
    DELETED: "Equipment expense entry deleted successfully",
} as const;

export const EQUIPMENT_REPORT_SUCCESS_MESSAGES = {
    DASHBOARD_FETCHED: "Equipment dashboard summary fetched successfully",
    BY_EQUIPMENT_FETCHED: "Per-equipment profit report fetched successfully",
    PARTY_LEDGER_FETCHED: "Equipment party ledger fetched successfully",
    DRIVER_LEDGER_FETCHED: "Equipment driver ledger fetched successfully",
} as const;

export const MANDI_SUCCESS_MESSAGES = {
    DISTRICTS_FETCHED: "Mandi districts fetched successfully",
    YARDS_FETCHED: "Mandi yards fetched successfully",
    YARD_FETCHED: "Mandi yard fetched successfully",
    COMMODITIES_FETCHED: "Mandi commodities fetched successfully",
    CATEGORIES_FETCHED: "Commodity categories fetched successfully",
    YARD_PRICES_FETCHED: "Mandi-wise prices fetched successfully",
    COMMODITY_COMPARE_FETCHED: "Commodity comparison prices fetched successfully",
    PRICE_HISTORY_FETCHED: "Price history and trends fetched successfully",
    MY_CROP_PRICES_FETCHED: "My crop mandi prices fetched successfully",
    PREFERENCES_FETCHED: "Mandi preferences fetched successfully",
    PREFERENCES_UPDATED: "Mandi preferences updated successfully",
    SYNC_TRIGGERED: "Mandi price sync completed",
    SYNC_LOGS_FETCHED: "Mandi sync logs fetched successfully",
} as const;
