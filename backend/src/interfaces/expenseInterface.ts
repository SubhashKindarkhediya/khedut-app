import type { ENTRY_SOURCE, EXPENSE_ALLOCATION_SCOPE, EXPENSE_CATEGORY, EXPENSE_KIND, EXPENSE_REF_TYPE, EXPENSE_SPLIT_MODE, ITEM_UNIT, PAYMENT_STATUS } from "../constants/app";
import type { commonAttributes } from "./commonInterface";

export interface IPartnerShareOverrideItem {
    contactId: string;
    sharePct: number;
}

export interface IExpenseAttributes extends commonAttributes {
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
    partnerShareOverrides?: IPartnerShareOverrideItem[] | null;
    attachmentUrl?: string | null;
    attachmentUrls?: string[];
    notes?: string | null;
}

export interface IExpenseAllocationAttributes extends commonAttributes {
    id: string;
    userId: string;
    expenseId: string;
    cropId: string;
    farmId: string;
    farmYearId: string;
    allocatedPct: number | string;
    allocatedAmount: number | string;
    areaWeight?: number | string | null;
}
