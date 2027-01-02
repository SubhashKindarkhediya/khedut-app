import type { COMMON_STATUS, DRIVER_FEE_TYPE, EQUIPMENT_META_TYPE, RENTAL_BILLING_UNIT } from "../constants/app";
import type { commonAttributes } from "./commonInterface";

export interface IUserEquipmentMetaAttributes extends commonAttributes {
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
    joiningDate?: Date | null;
    endDate?: Date | null;
    notes?: string | null;
}
