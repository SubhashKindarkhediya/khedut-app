import type { Optional } from "sequelize";
import type { CONTACT_TYPE, EQUIPMENT_EXPENSE_CATEGORY, ITEM_UNIT, PAYMENT_MODE, PAYMENT_STATUS } from "../constants/app";
import type { IEquipmentExpenseAttributes } from "../interfaces/equipmentExpenseInterface";

export type TEquipmentExpenseCreationAttributes = Optional<
    IEquipmentExpenseAttributes,
    | "id"
    | "farmYearId"
    | "contactId"
    | "qty"
    | "unit"
    | "rate"
    | "paidAmount"
    | "pendingAmount"
    | "paymentStatus"
    | "attachmentUrls"
    | "notes"
    | "createdBy"
    | "updatedBy"
    | "deletedBy"
    | "createdAt"
    | "updatedAt"
    | "deletedAt"
>;

export type TEquipmentExpenseCreatePayload = {
    userId?: string;
    farmYearId?: string | null;
    equipmentId: string;
    contactId?: string | null;
    contactName?: string | null;
    contactPhone?: string | null;
    contactCountryCode?: string | null;
    contactType?: CONTACT_TYPE;
    contactVillage?: string | null;
    category: EQUIPMENT_EXPENSE_CATEGORY;
    expenseDate: Date | string;
    title: string;
    qty?: number | null;
    unit?: ITEM_UNIT | null;
    rate?: number | null;
    totalAmount?: number;
    paidAmount?: number;
    paidByContactId?: string | null;
    paymentMode?: PAYMENT_MODE;
    attachmentUrls?: string[];
    notes?: string | null;
};

export type TEquipmentExpenseUpdatePayload = {
    farmYearId?: string | null;
    equipmentId?: string;
    contactId?: string | null;
    contactName?: string | null;
    contactPhone?: string | null;
    contactCountryCode?: string | null;
    contactType?: CONTACT_TYPE;
    contactVillage?: string | null;
    category?: EQUIPMENT_EXPENSE_CATEGORY;
    expenseDate?: Date | string;
    title?: string;
    qty?: number | null;
    unit?: ITEM_UNIT | null;
    rate?: number | null;
    totalAmount?: number;
    attachmentUrls?: string[];
    notes?: string | null;
    paymentStatus?: PAYMENT_STATUS;
};
