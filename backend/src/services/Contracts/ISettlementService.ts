import type { IPartnerSettlementAttributes } from "../../interfaces";
import type { Expense } from "../../models/psql/expenseModel";
import type { PartnerSettlement } from "../../models/psql/settlementModel";
import type { TFilterReqData, TPartnerSettlementCreatePayload, TPartnerSettlementUpdatePayload, TSettlementCalculateQuery, TSyncLeaseRentPayload } from "../../types";
import type { ISequelizeCommonService, ISequelizeFilterResult } from "./ISequelizeCommonService";

export type TSettlementFilterReqData = TFilterReqData<IPartnerSettlementAttributes> & {
    startDate?: Date | string;
    endDate?: Date | string;
};

export interface IPartnerLedgerPosition {
    contactId: string;
    contactName: string;
    phone: string | null;
    memberType: string;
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

export interface ISettlementCalculationResult {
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

export interface ISettlementService extends ISequelizeCommonService<PartnerSettlement> {
    getFilter(reqData: TSettlementFilterReqData): ISequelizeFilterResult<PartnerSettlement, IPartnerSettlementAttributes>;
    createSettlement(payload: TPartnerSettlementCreatePayload, actorUserId: string, isAdmin: boolean): Promise<PartnerSettlement | null>;
    getSettlementById(id: string, requesterUserId: string, isAdmin: boolean): Promise<PartnerSettlement>;
    updateSettlement(payload: TPartnerSettlementUpdatePayload, actorUserId: string, isAdmin: boolean): Promise<PartnerSettlement | null>;
    deleteSettlement(id: string, actorUserId: string, isAdmin: boolean): Promise<{ deletedCount: number }>;
    calculateSettlement(query: TSettlementCalculateQuery, requesterUserId: string, isAdmin: boolean): Promise<ISettlementCalculationResult>;
    syncLeaseRentExpense(payload: TSyncLeaseRentPayload, actorUserId: string, isAdmin: boolean): Promise<Expense | null>;
}
