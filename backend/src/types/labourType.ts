import type { Optional } from "sequelize";
import type { CONTACT_TYPE, EXPENSE_ALLOCATION_SCOPE, EXPENSE_SPLIT_MODE, PAYMENT_MODE, WAGE_TYPE } from "../constants/app";
import type { IPartnerShareOverrideItem } from "../interfaces/expenseInterface";
import type { ILabourEntryAttributes } from "../interfaces/labourInterface";

export type TLabourEntryCreationAttributes = Optional<
    ILabourEntryAttributes,
    | "id"
    | "farmId"
    | "expenseId"
    | "contactId"
    | "wageType"
    | "workerCount"
    | "days"
    | "halfDayWorkerCount"
    | "halfDayCount"
    | "rate"
    | "paidAmount"
    | "pendingAmount"
    | "paymentStatus"
    | "allocationScope"
    | "splitMode"
    | "partnerShareOverrides"
    | "notes"
    | "createdBy"
    | "updatedBy"
    | "deletedBy"
    | "createdAt"
    | "updatedAt"
    | "deletedAt"
>;

export type TLabourAllocationInputItem = {
    cropId: string;
    allocatedAmount?: number;
};

export type TLabourCreatePayload = {
    userId?: string;
    farmYearId?: string;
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
    allocations?: TLabourAllocationInputItem[];
    partnerShareOverrides?: IPartnerShareOverrideItem[] | null;
    contactId?: string | null;
    contactName?: string | null;
    contactPhone?: string | null;
    contactCountryCode?: string | null;
    contactType?: CONTACT_TYPE;
    contactVillage?: string | null;
    paidAmount?: number;
    paidByContactId?: string | null;
    paymentMode?: PAYMENT_MODE;
    paymentReferenceNo?: string | null;
    notes?: string | null;
};

export type TLabourUpdatePayload = {
    id: string;
    farmYearId?: string;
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
    allocations?: TLabourAllocationInputItem[];
    partnerShareOverrides?: IPartnerShareOverrideItem[] | null;
    contactId?: string | null;
    contactName?: string | null;
    contactPhone?: string | null;
    contactCountryCode?: string | null;
    contactType?: CONTACT_TYPE;
    contactVillage?: string | null;
    notes?: string | null;
};
