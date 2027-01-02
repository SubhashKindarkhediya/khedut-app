import type { CONTACT_TYPE, PAYMENT_MODE, PAYMENT_STATUS, RENTAL_BILLING_UNIT, RENTAL_DRIVER_FEE_TYPE } from "../constants/app";
import type { ICommonTimestamps } from "./commonType";
import type { IPayment } from "./paymentType";

interface IRentalPartnerShareOverrideItem {
    contactId: string;
    sharePct: number;
}

export interface IEquipmentRentalRefEquipment {
    id: string;
    name: string;
    category: string;
    brandModel?: string | null;
}

export interface IEquipmentRentalRefContact {
    id: string;
    name: string;
    phone?: string | null;
    contactType: CONTACT_TYPE;
    village?: string | null;
}

export interface IEquipmentRental extends ICommonTimestamps {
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
    partnerShareOverrides?: IRentalPartnerShareOverrideItem[] | null;
    notes?: string | null;
    equipment?: IEquipmentRentalRefEquipment | null;
    attachedEquipment?: IEquipmentRentalRefEquipment | null;
    partyContact?: IEquipmentRentalRefContact | null;
    driverContact?: IEquipmentRentalRefContact | null;
    payments?: IPayment[];
}

export interface ICreateEquipmentRentalPayload {
    farmYearId?: string | null;
    equipmentId: string;
    attachedEquipmentId?: string | null;
    partyContactId?: string | null;
    partyContactName?: string | null;
    partyContactPhone?: string | null;
    partyContactType?: CONTACT_TYPE;
    driverContactId?: string | null;
    rentalDate: string;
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
    notes?: string | null;
}

export type IUpdateEquipmentRentalPayload = Omit<Partial<ICreateEquipmentRentalPayload>, "receivedAmount" | "receivedByContactId" | "paymentMode" | "paymentReferenceNo">;
