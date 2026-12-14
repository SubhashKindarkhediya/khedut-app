import type { PAYMENT_DIRECTION, PAYMENT_MODE, PAYMENT_TARGET_TYPE } from "../constants/app";
import type { commonAttributes } from "./commonInterface";

export interface IPaymentAttributes extends commonAttributes {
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
}
