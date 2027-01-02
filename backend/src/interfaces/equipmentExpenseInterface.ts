import type { EQUIPMENT_EXPENSE_CATEGORY, ITEM_UNIT, PAYMENT_STATUS } from "../constants/app";
import type { commonAttributes } from "./commonInterface";

export interface IEquipmentExpenseAttributes extends commonAttributes {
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
}
