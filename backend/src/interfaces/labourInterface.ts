import type { EXPENSE_ALLOCATION_SCOPE, EXPENSE_SPLIT_MODE, PAYMENT_STATUS, WAGE_TYPE } from "../constants/app";
import type { commonAttributes } from "./commonInterface";
import type { IPartnerShareOverrideItem } from "./expenseInterface";

export interface ILabourEntryAttributes extends commonAttributes {
    id: string;
    userId: string;
    farmYearId: string;
    farmId?: string | null;
    expenseId?: string | null;
    contactId?: string | null;
    workDate: string;
    workTitle: string;
    wageType: WAGE_TYPE;
    workerCount: number;
    days?: number | string | null;
    halfDayWorkerCount: number;
    halfDayCount?: number | string | null;
    rate?: number | string | null;
    totalAmount: number | string;
    paidAmount: number | string;
    pendingAmount: number | string;
    paymentStatus: PAYMENT_STATUS;
    allocationScope: EXPENSE_ALLOCATION_SCOPE;
    splitMode: EXPENSE_SPLIT_MODE;
    partnerShareOverrides?: IPartnerShareOverrideItem[] | null;
    notes?: string | null;
}
