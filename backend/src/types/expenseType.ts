import type { Optional } from "sequelize";
import type { CONTACT_TYPE, ENTRY_SOURCE, EXPENSE_ALLOCATION_SCOPE, EXPENSE_CATEGORY, EXPENSE_KIND, EXPENSE_SPLIT_MODE, ITEM_UNIT, PAYMENT_MODE } from "../constants/app";
import type { IExpenseAllocationAttributes, IExpenseAttributes, IPartnerShareOverrideItem } from "../interfaces/expenseInterface";

export type TExpenseCreationAttributes = Optional<
    IExpenseAttributes,
    | "id"
    | "farmId"
    | "allocationScope"
    | "splitMode"
    | "contactId"
    | "qty"
    | "unit"
    | "rate"
    | "paidAmount"
    | "pendingAmount"
    | "paymentStatus"
    | "source"
    | "refType"
    | "refId"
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

export type TExpenseAllocationCreationAttributes = Optional<IExpenseAllocationAttributes, "id" | "areaWeight" | "createdBy" | "updatedBy" | "deletedBy" | "createdAt" | "updatedAt" | "deletedAt">;

export type TExpenseAllocationInputItem = {
    cropId: string;
    allocatedAmount?: number;
};

export type TExpenseCreatePayload = {
    userId?: string;
    farmYearId?: string;
    farmId?: string | null;
    expenseDate: string;
    kind: EXPENSE_KIND;
    category: EXPENSE_CATEGORY;
    allocationScope?: EXPENSE_ALLOCATION_SCOPE;
    splitMode?: EXPENSE_SPLIT_MODE;
    cropIds?: string[];
    allocations?: TExpenseAllocationInputItem[];
    contactId?: string | null;
    contactName?: string | null;
    contactPhone?: string | null;
    contactCountryCode?: string | null;
    contactType?: CONTACT_TYPE;
    contactVillage?: string | null;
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
    partnerShareOverrides?: IPartnerShareOverrideItem[] | null;
    attachmentUrl?: string | null;
    attachmentUrls?: string[] | null;
    notes?: string | null;
};

export type TExpenseUpdatePayload = {
    id: string;
    farmYearId?: string;
    farmId?: string | null;
    expenseDate?: string;
    kind?: EXPENSE_KIND;
    category?: EXPENSE_CATEGORY;
    allocationScope?: EXPENSE_ALLOCATION_SCOPE;
    splitMode?: EXPENSE_SPLIT_MODE;
    cropIds?: string[];
    allocations?: TExpenseAllocationInputItem[];
    contactId?: string | null;
    contactName?: string | null;
    contactPhone?: string | null;
    contactCountryCode?: string | null;
    contactType?: CONTACT_TYPE;
    contactVillage?: string | null;
    itemName?: string;
    qty?: number | null;
    unit?: ITEM_UNIT | null;
    rate?: number | null;
    totalAmount?: number;
    partnerShareOverrides?: IPartnerShareOverrideItem[] | null;
    attachmentUrl?: string | null;
    attachmentUrls?: string[] | null;
    notes?: string | null;
};
