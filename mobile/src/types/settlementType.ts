import type { LAND_TYPE, META_MEMBER_TYPE, PAYMENT_MODE } from "../constants/app";
import type { ICommonTimestamps } from "./commonType";
import type { IContact } from "./contactType";

export interface IPartnerSettlement extends ICommonTimestamps {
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
    farm?: { id: string; name: string; landType: LAND_TYPE } | null;
    farmYear?: { id: string; label: string; isCurrent: boolean } | null;
    crop?: { id: string; cropCode: string; cropName: string; seasonType: string } | null;
    fromContact?: Pick<IContact, "id" | "name" | "phone" | "isSelf"> | null;
    toContact?: Pick<IContact, "id" | "name" | "phone" | "isSelf"> | null;
}

export interface IPartnerLedgerPosition {
    contactId: string;
    contactName: string;
    phone: string | null;
    memberType: META_MEMBER_TYPE | string;
    expenseSharePct: number;
    incomeSharePct: number;
    paidExpenses: number;
    expectedExpenseShare: number;
    receivedIncome: number;
    expectedIncomeShare: number;
    netBeforeSettlement: number;
    settledPaid: number;
    settledReceived: number;
    remainingNet: number;
}

export interface ISettlementTransferSuggestion {
    fromContactId: string;
    fromName: string;
    toContactId: string;
    toName: string;
    amount: number;
}

export interface ISettlementCalculationResponse {
    farmId: string;
    farmName: string;
    farmYearId: string;
    farmYearLabel: string;
    cropId: string | null;
    isSoloFarm: boolean;
    totals: {
        totalPaidExpenses: number;
        totalReceivedIncome: number;
        totalSettled: number;
    };
    partners: IPartnerLedgerPosition[];
    transfers: ISettlementTransferSuggestion[];
}

export interface ICreateSettlementPayload {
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
}

export interface IUpdateSettlementPayload {
    fromContactId?: string;
    toContactId?: string;
    amount?: number;
    settledOn?: string;
    paymentMode?: PAYMENT_MODE;
    referenceNo?: string | null;
    notes?: string | null;
}

export interface ISyncLeaseRentPayload {
    farmId: string;
    farmYearId: string;
    expenseDate?: string;
    cropIds?: string[];
}
