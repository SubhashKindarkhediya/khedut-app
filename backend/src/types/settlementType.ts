import type { Optional } from "sequelize";
import type { PAYMENT_MODE } from "../constants/app";
import type { IPartnerSettlementAttributes } from "../interfaces/settlementInterface";

export type TPartnerSettlementCreationAttributes = Optional<
    IPartnerSettlementAttributes,
    "id" | "cropId" | "paymentMode" | "referenceNo" | "notes" | "createdBy" | "updatedBy" | "deletedBy" | "createdAt" | "updatedAt" | "deletedAt"
>;

export type TPartnerSettlementCreatePayload = {
    userId?: string;
    farmYearId: string;
    farmId: string;
    cropId?: string | null;
    fromContactId: string;
    toContactId: string;
    amount: number;
    settledOn: string;
    paymentMode?: PAYMENT_MODE;
    referenceNo?: string | null;
    notes?: string | null;
};

export type TPartnerSettlementUpdatePayload = {
    id: string;
    fromContactId?: string;
    toContactId?: string;
    amount?: number;
    settledOn?: string;
    paymentMode?: PAYMENT_MODE;
    referenceNo?: string | null;
    notes?: string | null;
};

export type TSettlementCalculateQuery = {
    farmId: string;
    farmYearId: string;
    cropId?: string | null;
};

export type TSyncLeaseRentPayload = {
    farmId: string;
    farmYearId: string;
    expenseDate?: string;
    cropIds?: string[];
};
