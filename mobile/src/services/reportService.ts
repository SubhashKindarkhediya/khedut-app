import { apiClient } from "../configs/apiClient";
import { API_ENDPOINTS, type SEASON_TYPE } from "../constants";
import type { IApiResponse, IDashboardSummaryResponse, IPendingDuesResponse } from "../types";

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
};
