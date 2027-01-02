import type { COMMON_STATUS, CONTACT_TYPE, DRIVER_FEE_TYPE, EQUIPMENT_META_TYPE, RENTAL_BILLING_UNIT } from "../constants/app";
import type { IUserEquipmentMetaAttributes } from "../interfaces/userEquipmentMetaInterface";
import type { TFilterReqData } from "./commonType";

export type TUserEquipmentMetaCreatePayload = {
    ownerUserId?: string;
    equipmentId: string;
    farmYearId?: string | null;
    metaType: EQUIPMENT_META_TYPE;
    contactId?: string | null;
    contactName?: string | null;
    contactPhone?: string | null;
    contactCountryCode?: string | null;
    contactType?: CONTACT_TYPE;
    contactVillage?: string | null;
    isPrimary?: boolean;
    driverFeeType?: DRIVER_FEE_TYPE;
    driverFeeValue?: number;
    expenseSharePct?: number;
    incomeSharePct?: number;
    billingUnit?: RENTAL_BILLING_UNIT | null;
    defaultRate?: number | null;
    isActive?: COMMON_STATUS;
    joiningDate?: Date | string | null;
    endDate?: Date | string | null;
    notes?: string | null;
};

export type TUserEquipmentMetaUpdatePayload = Partial<Omit<IUserEquipmentMetaAttributes, "id" | "ownerUserId" | "equipmentId" | "metaType" | "createdBy" | "createdAt" | "updatedAt" | "deletedAt">>;

export type TUserEquipmentMetaContextQuery = {
    equipmentId: string;
    farmYearId?: string | null;
    metaType?: EQUIPMENT_META_TYPE;
    isActive?: COMMON_STATUS;
};

export type TUserEquipmentMetaFilterReqData = TFilterReqData<IUserEquipmentMetaAttributes>;
