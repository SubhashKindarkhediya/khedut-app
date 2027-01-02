import type { PAYMENT_DIRECTION, PAYMENT_MODE, PAYMENT_TARGET_TYPE } from "../constants/app";
import type { ICommonTimestamps } from "./commonType";

export interface IPaymentPartnerSummary {
    id: string;
    name: string;
    phone?: string | null;
    isSelf: boolean;
}

export interface IPayment extends ICommonTimestamps {
    id: string;
    userId: string;
    farmYearId?: string | null;
    direction: PAYMENT_DIRECTION;
    targetType: PAYMENT_TARGET_TYPE;
    targetId: string;
    partnerContactId: string;
    counterpartyContactId?: string | null;
    amount: number | string;
    paymentDate: string;
    paymentMode: PAYMENT_MODE;
    referenceNo?: string | null;
    notes?: string | null;
    partnerContact?: IPaymentPartnerSummary | null;
}

export interface ICreatePaymentPayload {
    farmYearId?: string | null;
    targetType: PAYMENT_TARGET_TYPE;
    targetId: string;
    direction?: PAYMENT_DIRECTION;
    partnerContactId?: string | null;
    amount: number;
    paymentDate: string;
    paymentMode?: PAYMENT_MODE;
    referenceNo?: string | null;
    notes?: string | null;
}

export interface IUpdatePaymentPayload {
    partnerContactId?: string | null;
    amount?: number;
    paymentDate?: string;
    paymentMode?: PAYMENT_MODE;
    referenceNo?: string | null;
    notes?: string | null;
}
