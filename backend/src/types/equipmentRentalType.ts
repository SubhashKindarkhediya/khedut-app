import type { Optional } from "sequelize";
import type { CONTACT_TYPE, PAYMENT_MODE, PAYMENT_STATUS, RENTAL_BILLING_UNIT, RENTAL_DRIVER_FEE_TYPE } from "../constants/app";
import type { IEquipmentRentalAttributes } from "../interfaces/equipmentRentalInterface";
import type { IPartnerShareOverrideItem } from "../interfaces/expenseInterface";

export type TEquipmentRentalCreationAttributes = Optional<
    IEquipmentRentalAttributes,
    | "id"
    | "farmYearId"
    | "attachedEquipmentId"
    | "driverContactId"
    | "village"
    | "durationMinutes"
    | "qty"
    | "rate"
    | "receivedAmount"
    | "pendingAmount"
    | "paymentStatus"
    | "driverFeeType"
    | "driverFeeRate"
    | "driverFeeAmount"
    | "partnerShareOverrides"
    | "notes"
    | "createdBy"
    | "updatedBy"
    | "deletedBy"
    | "createdAt"
    | "updatedAt"
    | "deletedAt"
>;

export type TEquipmentRentalCreatePayload = {
    userId?: string;
    farmYearId?: string | null;
    equipmentId: string;
    attachedEquipmentId?: string | null;
    partyContactId?: string | null;
    partyContactName?: string | null;
    partyContactPhone?: string | null;
    partyContactCountryCode?: string | null;
    partyContactType?: CONTACT_TYPE;
    partyContactVillage?: string | null;
    driverContactId?: string | null;
    rentalDate: Date | string;
    workTitle: string;
    village?: string | null;
    billingUnit: RENTAL_BILLING_UNIT;
    durationMinutes?: number | null;
    qty?: number | null;
    rate?: number | null;
    totalAmount?: number;
    receivedAmount?: number;
    receivedByContactId?: string | null;
    paymentMode?: PAYMENT_MODE;
    driverFeeType?: RENTAL_DRIVER_FEE_TYPE;
    driverFeeRate?: number | null;
    driverFeeAmount?: number | null;
    partnerShareOverrides?: IPartnerShareOverrideItem[] | null;
    notes?: string | null;
};

export type TEquipmentRentalUpdatePayload = {
    farmYearId?: string | null;
    equipmentId?: string;
    attachedEquipmentId?: string | null;
    partyContactId?: string;
    partyContactName?: string | null;
    partyContactPhone?: string | null;
    partyContactCountryCode?: string | null;
    partyContactType?: CONTACT_TYPE;
    partyContactVillage?: string | null;
    driverContactId?: string | null;
    rentalDate?: Date | string;
    workTitle?: string;
    village?: string | null;
    billingUnit?: RENTAL_BILLING_UNIT;
    durationMinutes?: number | null;
    qty?: number | null;
    rate?: number | null;
    totalAmount?: number;
    driverFeeType?: RENTAL_DRIVER_FEE_TYPE;
    driverFeeRate?: number | null;
    driverFeeAmount?: number | null;
    partnerShareOverrides?: IPartnerShareOverrideItem[] | null;
    notes?: string | null;
    paymentStatus?: PAYMENT_STATUS;
};
