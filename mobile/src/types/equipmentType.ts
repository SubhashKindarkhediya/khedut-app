import type { COMMON_STATUS, DRIVER_FEE_TYPE, EQUIPMENT_CATEGORY, EQUIPMENT_META_TYPE, RENTAL_BILLING_UNIT } from "../constants/app";
import type { ICommonTimestamps } from "./commonType";

export interface IEquipment extends ICommonTimestamps {
    id: string;
    userId: string;
    name: string;
    category: EQUIPMENT_CATEGORY;
    brandModel?: string | null;
    notes?: string | null;
    status: COMMON_STATUS;
}

export interface ICreateEquipmentPayload {
    name: string;
    category: EQUIPMENT_CATEGORY;
    brandModel?: string | null;
    notes?: string | null;
    status?: COMMON_STATUS;
}

export type IUpdateEquipmentPayload = Partial<ICreateEquipmentPayload>;

export interface IUserEquipmentMeta extends ICommonTimestamps {
    id: string;
    ownerUserId: string;
    equipmentId: string;
    farmYearId?: string | null;
    metaType: EQUIPMENT_META_TYPE;
    contactId?: string | null;
    isPrimary: boolean;
    driverFeeType: DRIVER_FEE_TYPE;
    driverFeeValue: number;
    expenseSharePct: number;
    incomeSharePct: number;
    billingUnit?: RENTAL_BILLING_UNIT | null;
    defaultRate?: number | null;
    isActive: COMMON_STATUS;
    joiningDate?: string | null;
    endDate?: string | null;
    notes?: string | null;
}

export interface ICreateUserEquipmentMetaPayload {
    equipmentId: string;
    farmYearId?: string | null;
    metaType: EQUIPMENT_META_TYPE;
    contactId?: string | null;
    contactName?: string | null;
    contactPhone?: string | null;
    contactType?: string;
    isPrimary?: boolean;
    driverFeeType?: DRIVER_FEE_TYPE;
    driverFeeValue?: number;
    expenseSharePct?: number;
    incomeSharePct?: number;
    billingUnit?: RENTAL_BILLING_UNIT | null;
    defaultRate?: number | null;
    isActive?: COMMON_STATUS;
    notes?: string | null;
}

export type IUpdateUserEquipmentMetaPayload = Partial<Omit<ICreateUserEquipmentMetaPayload, "equipmentId" | "metaType" | "contactName" | "contactPhone">>;
