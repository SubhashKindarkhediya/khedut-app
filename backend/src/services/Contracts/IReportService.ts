import type { TPartyLedgerQuery, TReportFilterQuery } from "../../types";

export interface IReportService {
    getDashboardSummary(query: TReportFilterQuery, requesterUserId: string, isAdmin: boolean): Promise<Record<string, unknown>>;
    getCropProfitLoss(query: TReportFilterQuery, requesterUserId: string, isAdmin: boolean): Promise<Record<string, unknown>>;
    getExpenseBreakdown(query: TReportFilterQuery, requesterUserId: string, isAdmin: boolean): Promise<Record<string, unknown>>;
    getPendingDues(query: TReportFilterQuery, requesterUserId: string, isAdmin: boolean): Promise<Record<string, unknown>>;
    getPartyLedger(query: TPartyLedgerQuery, requesterUserId: string, isAdmin: boolean): Promise<Record<string, unknown>>;
}
