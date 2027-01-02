import type { CONTACT_TYPE, EQUIPMENT_EXPENSE_CATEGORY, ITEM_UNIT, PAYMENT_MODE, PAYMENT_STATUS } from "../constants/app";
import type { ICommonTimestamps } from "./commonType";
import type { IEquipmentRentalRefContact, IEquipmentRentalRefEquipment } from "./equipmentRentalType";
import type { IPayment } from "./paymentType";

export interface IEquipmentExpense extends ICommonTimestamps {
    id: string;
    userId: string;
    farmYearId?: string | null;
    equipmentId: string;
    contactId?: string | null;
    category: EQUIPMENT_EXPENSE_CATEGORY;
    expenseDate: string;
    title: string;
    qty?: number | string | null;
    unit?: ITEM_UNIT | null;
    rate?: number | string | null;
    totalAmount: number | string;
    paidAmount: number | string;
    pendingAmount: number | string;
    paymentStatus: PAYMENT_STATUS;
    attachmentUrls?: string[];
    notes?: string | null;
    equipment?: IEquipmentRentalRefEquipment | null;
    contact?: IEquipmentRentalRefContact | null;
    payments?: IPayment[];
}

export interface ICreateEquipmentExpensePayload {
    farmYearId?: string | null;
    equipmentId: string;
    contactId?: string | null;
    contactName?: string | null;
    contactPhone?: string | null;
    contactType?: CONTACT_TYPE;
    category: EQUIPMENT_EXPENSE_CATEGORY;
    expenseDate: string;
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
}

export type IUpdateEquipmentExpensePayload = Omit<Partial<ICreateEquipmentExpensePayload>, "paidAmount" | "paidByContactId" | "paymentMode" | "paymentReferenceNo">;
