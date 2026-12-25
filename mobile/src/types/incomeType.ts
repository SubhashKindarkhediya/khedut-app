import type { CONTACT_TYPE, ENTRY_SOURCE, EXPENSE_ALLOCATION_SCOPE, EXPENSE_SPLIT_MODE, INCOME_CATEGORY, INCOME_KIND, ITEM_UNIT, LAND_TYPE, PAYMENT_MODE, PAYMENT_STATUS } from "../constants/app";
import type { ICommonTimestamps } from "./commonType";
import type { IContact } from "./contactType";
import type { IExpenseAllocationInputItem, IExpenseCropSummary } from "./expenseType";
import type { IPayment } from "./paymentType";

export interface IPartnerShareOverrideItem {
    contactId: string;
    sharePct: number;
}

export interface IIncomeAllocation {
    id: string;
    incomeId: string;
    cropId: string;
    farmId: string;
    farmYearId: string;
    allocatedPct: number | string;
    allocatedAmount: number | string;
    areaWeight?: number | string | null;
    crop?: IExpenseCropSummary | null;
}

export interface IIncome extends ICommonTimestamps {
    id: string;
    userId: string;
    farmYearId: string;
    farmId?: string | null;
    incomeDate: string;
    kind: INCOME_KIND;
    category: INCOME_CATEGORY;
    allocationScope: EXPENSE_ALLOCATION_SCOPE;
    splitMode: EXPENSE_SPLIT_MODE;
    contactId?: string | null;
    title: string;
    qty?: number | string | null;
    unit?: ITEM_UNIT | null;
    rate?: number | string | null;
    totalAmount: number | string;
    receivedAmount: number | string;
    pendingAmount: number | string;
    paymentStatus: PAYMENT_STATUS;
    source: ENTRY_SOURCE;
    partnerShareOverrides?: IPartnerShareOverrideItem[] | null;
    attachmentUrl?: string | null;
    attachmentUrls?: string[];
    notes?: string | null;
    contact?: Pick<IContact, "id" | "name" | "phone" | "contactType"> | null;
    farm?: { id: string; name: string; landType: LAND_TYPE; village?: string | null } | null;
    farmYear?: { id: string; label: string; isCurrent: boolean } | null;
    allocations?: IIncomeAllocation[];
    payments?: IPayment[];
}

export interface ICreateIncomePayload {
    farmYearId?: string | null;
    farmId?: string | null;
    incomeDate: string;
    kind: INCOME_KIND;
    category: INCOME_CATEGORY;
    allocationScope?: EXPENSE_ALLOCATION_SCOPE;
    splitMode?: EXPENSE_SPLIT_MODE;
    cropIds?: string[];
    allocations?: IExpenseAllocationInputItem[];
    contactId?: string | null;
    contactName?: string;
    contactPhone?: string | null;
    contactType?: CONTACT_TYPE;
    title: string;
    qty?: number | null;
    unit?: ITEM_UNIT | null;
    rate?: number | null;
    totalAmount?: number;
    receivedAmount?: number;
    receivedByContactId?: string | null;
    paymentMode?: PAYMENT_MODE;
    paymentReferenceNo?: string | null;
    source?: ENTRY_SOURCE;
    partnerShareOverrides?: IPartnerShareOverrideItem[] | null;
    attachmentUrl?: string | null;
    attachmentUrls?: string[] | null;
    notes?: string | null;
}

export interface IUpdateIncomePayload {
    farmYearId?: string | null;
    farmId?: string | null;
    incomeDate?: string;
    kind?: INCOME_KIND;
    category?: INCOME_CATEGORY;
    allocationScope?: EXPENSE_ALLOCATION_SCOPE;
    splitMode?: EXPENSE_SPLIT_MODE;
    cropIds?: string[];
    allocations?: IExpenseAllocationInputItem[];
    contactId?: string | null;
    contactName?: string;
    contactPhone?: string | null;
    contactType?: CONTACT_TYPE;
    title?: string;
    qty?: number | null;
    unit?: ITEM_UNIT | null;
    rate?: number | null;
    totalAmount?: number;
    partnerShareOverrides?: IPartnerShareOverrideItem[] | null;
    attachmentUrl?: string | null;
    attachmentUrls?: string[] | null;
    notes?: string | null;
}

export interface IIncomeFilterParams {
    farmYearId?: string;
    farmId?: string;
    cropId?: string;
    kind?: INCOME_KIND;
    category?: INCOME_CATEGORY;
    paymentStatus?: PAYMENT_STATUS;
    contactId?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    includeDetails?: boolean;
    sort?: string;
}
