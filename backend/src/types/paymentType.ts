import type { Optional } from "sequelize";
import type { PAYMENT_DIRECTION, PAYMENT_MODE, PAYMENT_TARGET_TYPE } from "../constants/app";
import type { IPaymentAttributes } from "../interfaces/paymentInterface";

export type TPaymentCreationAttributes = Optional<
    IPaymentAttributes,
    "id" | "farmYearId" | "counterpartyContactId" | "paymentMode" | "referenceNo" | "notes" | "createdBy" | "updatedBy" | "deletedBy" | "createdAt" | "updatedAt" | "deletedAt"
>;

export type TPaymentCreatePayload = {
    userId?: string;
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
};

export type TPaymentUpdatePayload = {
    id: string;
    partnerContactId?: string;
    amount?: number;
    paymentDate?: string;
    paymentMode?: PAYMENT_MODE;
    referenceNo?: string | null;
    notes?: string | null;
};
