import type { PAYMENT_STATUS, RENTAL_BILLING_UNIT, RENTAL_DRIVER_FEE_TYPE } from "../constants/app";
import type { commonAttributes } from "./commonInterface";
import type { IPartnerShareOverrideItem } from "./expenseInterface";

export interface IEquipmentRentalAttributes extends commonAttributes {
    id: string;
    userId: string;
    farmYearId?: string | null;
    equipmentId: string;
    attachedEquipmentId?: string | null;
    partyContactId: string;
    driverContactId?: string | null;
    rentalDate: string;
    workTitle: string;
    village?: string | null;
    billingUnit: RENTAL_BILLING_UNIT;
    durationMinutes?: number | null;
    qty?: number | string | null;
    rate?: number | string | null;
    totalAmount: number | string;
    receivedAmount: number | string;
    pendingAmount: number | string;
    paymentStatus: PAYMENT_STATUS;
    driverFeeType: RENTAL_DRIVER_FEE_TYPE;
    driverFeeRate?: number | string | null;
    driverFeeAmount: number | string;
    partnerShareOverrides?: IPartnerShareOverrideItem[] | null;
    notes?: string | null;
}
