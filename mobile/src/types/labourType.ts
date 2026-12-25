import type { CONTACT_TYPE, EXPENSE_ALLOCATION_SCOPE, EXPENSE_SPLIT_MODE, LAND_TYPE, PAYMENT_MODE, PAYMENT_STATUS, WAGE_TYPE } from "../constants/app";
import type { ICommonTimestamps } from "./commonType";
import type { IContact } from "./contactType";
import type { IExpenseAllocation, IExpenseAllocationInputItem } from "./expenseType";
import type { IPayment } from "./paymentType";

export interface ILabourExpenseSummary {
    id: string;
    allocationScope: EXPENSE_ALLOCATION_SCOPE;
    splitMode: EXPENSE_SPLIT_MODE;
    totalAmount: number | string;
    paidAmount: number | string;
    pendingAmount: number | string;
    paymentStatus: PAYMENT_STATUS;
    allocations?: IExpenseAllocation[];
    payments?: IPayment[];
}

export interface ILabourEntry extends ICommonTimestamps {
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
    halfDayWorkerCount?: number;
    halfDayCount?: number | string | null;
    rate?: number | string | null;
    totalAmount: number | string;
    paidAmount: number | string;
    pendingAmount: number | string;
    paymentStatus: PAYMENT_STATUS;
    allocationScope: EXPENSE_ALLOCATION_SCOPE;
    splitMode: EXPENSE_SPLIT_MODE;
    notes?: string | null;
    contact?: Pick<IContact, "id" | "name" | "phone" | "contactType"> | null;
    farm?: { id: string; name: string; landType: LAND_TYPE; village?: string | null } | null;
    farmYear?: { id: string; label: string; isCurrent: boolean } | null;
    expense?: ILabourExpenseSummary | null;
    payments?: IPayment[];
}

export interface ICreateLabourPayload {
    farmYearId?: string | null;
    farmId?: string | null;
    workDate: string;
    workTitle: string;
    wageType?: WAGE_TYPE;
    workerCount?: number;
    days?: number | null;
    halfDayWorkerCount?: number;
    halfDayCount?: number | null;
    rate?: number | null;
    totalAmount?: number;
    allocationScope?: EXPENSE_ALLOCATION_SCOPE;
    splitMode?: EXPENSE_SPLIT_MODE;
    cropIds?: string[];
    allocations?: IExpenseAllocationInputItem[];
    contactId?: string | null;
    contactName?: string;
    contactPhone?: string | null;
    contactType?: CONTACT_TYPE;
    paidAmount?: number;
    paidByContactId?: string | null;
    paymentMode?: PAYMENT_MODE;
    paymentReferenceNo?: string | null;
    notes?: string | null;
}

export interface IUpdateLabourPayload {
    farmYearId?: string | null;
    farmId?: string | null;
    workDate?: string;
    workTitle?: string;
    wageType?: WAGE_TYPE;
    workerCount?: number;
    days?: number | null;
    halfDayWorkerCount?: number;
    halfDayCount?: number | null;
    rate?: number | null;
    totalAmount?: number;
    allocationScope?: EXPENSE_ALLOCATION_SCOPE;
    splitMode?: EXPENSE_SPLIT_MODE;
    cropIds?: string[];
    allocations?: IExpenseAllocationInputItem[];
    contactId?: string | null;
    contactName?: string;
    contactPhone?: string | null;
    contactType?: CONTACT_TYPE;
    notes?: string | null;
}

export interface ILabourFilterParams {
    farmYearId?: string;
    farmId?: string;
    cropId?: string;
    wageType?: WAGE_TYPE;
    paymentStatus?: PAYMENT_STATUS;
    contactId?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    includeDetails?: boolean;
    sort?: string;
}
