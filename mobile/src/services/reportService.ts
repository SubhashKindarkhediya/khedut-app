import { apiClient } from "../configs/apiClient";
import { API_ENDPOINTS, type SEASON_TYPE } from "../constants";
import type { IApiResponse, ICropProfitLossResponse, IDashboardSummaryResponse, IExpenseBreakdownResponse, IPartyLedgerResponse, IPendingDuesResponse } from "../types";

export const reportService = {
    async getDashboard(params?: { farmYearId?: string; farmId?: string; seasonType?: SEASON_TYPE; cropId?: string }): Promise<IDashboardSummaryResponse> {
        const response = await apiClient.get<IApiResponse<IDashboardSummaryResponse>>(API_ENDPOINTS.REPORT.DASHBOARD, {
            params,
        });
        return response.data.data;
    },

    async getPendingDues(params?: { farmYearId?: string; farmId?: string; contactId?: string }): Promise<IPendingDuesResponse> {
        const response = await apiClient.get<IApiResponse<IPendingDuesResponse>>(API_ENDPOINTS.REPORT.PENDING_DUES, {
            params,
        });
        return response.data.data;
    },

    async getCropProfitLoss(params?: { farmYearId?: string; farmId?: string; seasonType?: SEASON_TYPE; cropId?: string }): Promise<ICropProfitLossResponse> {
        const response = await apiClient.get<IApiResponse<ICropProfitLossResponse>>(API_ENDPOINTS.REPORT.CROP_PROFIT_LOSS, {
            params,
        });
        return response.data.data;
    },

    async getExpenseBreakdown(params?: { farmYearId?: string; farmId?: string; seasonType?: SEASON_TYPE; cropId?: string }): Promise<IExpenseBreakdownResponse> {
        const response = await apiClient.get<IApiResponse<IExpenseBreakdownResponse>>(API_ENDPOINTS.REPORT.EXPENSE_BREAKDOWN, {
            params,
        });
        return response.data.data;
    },

    async getPartyLedger(params: { contactId: string; farmYearId?: string }): Promise<IPartyLedgerResponse> {
        const response = await apiClient.get<IApiResponse<IPartyLedgerResponse>>(API_ENDPOINTS.REPORT.PARTY_LEDGER, {
            params,
        });
        return response.data.data;
    },
};
