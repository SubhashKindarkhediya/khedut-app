import type {
    CONTACT_TYPE,
    ENTRY_SOURCE,
    EXPENSE_ALLOCATION_SCOPE,
    EXPENSE_CATEGORY,
    EXPENSE_KIND,
    EXPENSE_REF_TYPE,
    EXPENSE_SPLIT_MODE,
    ITEM_UNIT,
    LAND_TYPE,
    PAYMENT_MODE,
    PAYMENT_STATUS,
} from "../constants/app";
import type { ICommonTimestamps } from "./commonType";
import type { IContact } from "./contactType";
import type { IPayment } from "./paymentType";

export interface IExpenseCropSummary {
    id: string;
    cropCode: string;
    cropName: string;
    seasonType: string;
    areaValue?: number | string | null;
    areaUnit: string;
    farmId: string;
}

export interface IExpenseAllocation {
    id: string;
    expenseId: string;
    cropId: string;
    farmId: string;
    farmYearId: string;
    allocatedPct: number | string;
    allocatedAmount: number | string;
    areaWeight?: number | string | null;
    crop?: IExpenseCropSummary | null;
}

export interface IExpense extends ICommonTimestamps {
    id: string;
    userId: string;
    farmYearId: string;
    farmId?: string | null;
    expenseDate: string;
    kind: EXPENSE_KIND;
    category: EXPENSE_CATEGORY;
    allocationScope: EXPENSE_ALLOCATION_SCOPE;
    splitMode: EXPENSE_SPLIT_MODE;
    contactId?: string | null;
    itemName: string;
    qty?: number | string | null;
    unit?: ITEM_UNIT | null;
    rate?: number | string | null;
    totalAmount: number | string;
    paidAmount: number | string;
    pendingAmount: number | string;
    paymentStatus: PAYMENT_STATUS;
    source: ENTRY_SOURCE;
    refType?: EXPENSE_REF_TYPE | null;
    refId?: string | null;
    attachmentUrl?: string | null;
    attachmentUrls?: string[];
    notes?: string | null;
    contact?: Pick<IContact, "id" | "name" | "phone" | "contactType"> | null;
    farm?: { id: string; name: string; landType: LAND_TYPE; village?: string | null } | null;
    farmYear?: { id: string; label: string; isCurrent: boolean } | null;
    allocations?: IExpenseAllocation[];
    payments?: IPayment[];
}

export interface IExpenseAllocationInputItem {
    cropId: string;
    allocatedAmount?: number;
}

export interface ICreateExpensePayload {
    farmYearId?: string | null;
    farmId?: string | null;
    expenseDate: string;
    kind: EXPENSE_KIND;
    category: EXPENSE_CATEGORY;
    allocationScope?: EXPENSE_ALLOCATION_SCOPE;
    splitMode?: EXPENSE_SPLIT_MODE;
    cropIds?: string[];
    allocations?: IExpenseAllocationInputItem[];
    contactId?: string | null;
    contactName?: string;
    contactPhone?: string | null;
    contactType?: CONTACT_TYPE;
    itemName: string;
    qty?: number | null;
    unit?: ITEM_UNIT | null;
    rate?: number | null;
    totalAmount?: number;
    paidAmount?: number;
    paidByContactId?: string | null;
    paymentMode?: PAYMENT_MODE;
    paymentReferenceNo?: string | null;
    source?: ENTRY_SOURCE;
    attachmentUrl?: string | null;
    attachmentUrls?: string[] | null;
    notes?: string | null;
}

export interface IUpdateExpensePayload {
    farmYearId?: string | null;
    farmId?: string | null;
    expenseDate?: string;
    kind?: EXPENSE_KIND;
    category?: EXPENSE_CATEGORY;
    allocationScope?: EXPENSE_ALLOCATION_SCOPE;
    splitMode?: EXPENSE_SPLIT_MODE;
    cropIds?: string[];
    allocations?: IExpenseAllocationInputItem[];
    contactId?: string | null;
    contactName?: string;
    contactPhone?: string | null;
    contactType?: CONTACT_TYPE;
    itemName?: string;
    qty?: number | null;
    unit?: ITEM_UNIT | null;
    rate?: number | null;
    totalAmount?: number;
    attachmentUrl?: string | null;
    attachmentUrls?: string[] | null;
    notes?: string | null;
}

export interface IExpenseFilterParams {
    farmYearId?: string;
    farmId?: string;
    cropId?: string;
    kind?: EXPENSE_KIND;
    category?: EXPENSE_CATEGORY;
    paymentStatus?: PAYMENT_STATUS;
    contactId?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    includeDetails?: boolean;
    sort?: string;
}
