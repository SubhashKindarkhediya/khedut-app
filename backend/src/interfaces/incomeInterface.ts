import type { ENTRY_SOURCE, EXPENSE_ALLOCATION_SCOPE, EXPENSE_SPLIT_MODE, INCOME_CATEGORY, INCOME_KIND, ITEM_UNIT, PAYMENT_STATUS } from "../constants/app";
import type { commonAttributes } from "./commonInterface";
import type { IPartnerShareOverrideItem } from "./expenseInterface";

export interface IIncomeAttributes extends commonAttributes {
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
}

export interface IIncomeAllocationAttributes extends commonAttributes {
    id: string;
    userId: string;
    incomeId: string;
    cropId: string;
    farmId: string;
    farmYearId: string;
    allocatedPct: number | string;
    allocatedAmount: number | string;
    areaWeight?: number | string | null;
}
