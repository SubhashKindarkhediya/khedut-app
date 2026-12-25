import type { Optional } from "sequelize";
import type { CONTACT_TYPE, ENTRY_SOURCE, EXPENSE_ALLOCATION_SCOPE, EXPENSE_SPLIT_MODE, INCOME_CATEGORY, INCOME_KIND, ITEM_UNIT, PAYMENT_MODE } from "../constants/app";
import type { IPartnerShareOverrideItem } from "../interfaces/expenseInterface";
import type { IIncomeAllocationAttributes, IIncomeAttributes } from "../interfaces/incomeInterface";

export type TIncomeCreationAttributes = Optional<
    IIncomeAttributes,
    | "id"
    | "farmId"
    | "allocationScope"
    | "splitMode"
    | "contactId"
    | "qty"
    | "unit"
    | "rate"
    | "receivedAmount"
    | "pendingAmount"
    | "paymentStatus"
    | "source"
    | "partnerShareOverrides"
    | "attachmentUrl"
    | "attachmentUrls"
    | "notes"
    | "createdBy"
    | "updatedBy"
    | "deletedBy"
    | "createdAt"
    | "updatedAt"
    | "deletedAt"
>;

export type TIncomeAllocationCreationAttributes = Optional<IIncomeAllocationAttributes, "id" | "areaWeight" | "createdBy" | "updatedBy" | "deletedBy" | "createdAt" | "updatedAt" | "deletedAt">;

export type TIncomeAllocationInputItem = {
    cropId: string;
    allocatedAmount?: number;
};

export type TIncomeCreatePayload = {
    userId?: string;
    farmYearId?: string;
    farmId?: string | null;
    incomeDate: string;
    kind: INCOME_KIND;
    category: INCOME_CATEGORY;
    allocationScope?: EXPENSE_ALLOCATION_SCOPE;
    splitMode?: EXPENSE_SPLIT_MODE;
    cropIds?: string[];
    allocations?: TIncomeAllocationInputItem[];
    contactId?: string | null;
    contactName?: string | null;
    contactPhone?: string | null;
    contactCountryCode?: string | null;
    contactType?: CONTACT_TYPE;
    contactVillage?: string | null;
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
};

export type TIncomeUpdatePayload = {
    id: string;
    farmYearId?: string;
    farmId?: string | null;
    incomeDate?: string;
    kind?: INCOME_KIND;
    category?: INCOME_CATEGORY;
    allocationScope?: EXPENSE_ALLOCATION_SCOPE;
    splitMode?: EXPENSE_SPLIT_MODE;
    cropIds?: string[];
    allocations?: TIncomeAllocationInputItem[];
    contactId?: string | null;
    contactName?: string | null;
    contactPhone?: string | null;
    contactCountryCode?: string | null;
    contactType?: CONTACT_TYPE;
    contactVillage?: string | null;
    title?: string;
    qty?: number | null;
    unit?: ITEM_UNIT | null;
    rate?: number | null;
    totalAmount?: number;
    partnerShareOverrides?: IPartnerShareOverrideItem[] | null;
    attachmentUrl?: string | null;
    attachmentUrls?: string[] | null;
    notes?: string | null;
};
