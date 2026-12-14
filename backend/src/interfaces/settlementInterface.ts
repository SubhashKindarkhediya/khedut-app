import type { PAYMENT_MODE } from "../constants/app";
import type { commonAttributes } from "./commonInterface";

export interface IPartnerSettlementAttributes extends commonAttributes {
    id: string;
    userId: string;
    farmYearId: string;
    farmId: string;
    cropId?: string | null;
    fromContactId: string;
    toContactId: string;
    amount: number | string;
    settledOn: string;
    paymentMode: PAYMENT_MODE;
    referenceNo?: string | null;
    notes?: string | null;
}
