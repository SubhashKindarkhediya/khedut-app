import { apiClient } from "../configs/apiClient";
import { API_ENDPOINTS } from "../constants";
import type { IApiResponse, IByEquipmentReport, IEquipmentDashboardSummary, IEquipmentDriverLedgerReport, IEquipmentPartyLedgerReport, IEquipmentReportFilterParams } from "../types";

export const equipmentReportService = {
    async getDashboard(params?: IEquipmentReportFilterParams): Promise<IEquipmentDashboardSummary> {
        const response = await apiClient.get<IApiResponse<IEquipmentDashboardSummary>>(API_ENDPOINTS.EQUIPMENT_REPORT.DASHBOARD, { params });
        return response.data.data;
    },

    async getByEquipment(params?: IEquipmentReportFilterParams): Promise<IByEquipmentReport> {
        const response = await apiClient.get<IApiResponse<IByEquipmentReport>>(API_ENDPOINTS.EQUIPMENT_REPORT.BY_EQUIPMENT, { params });
        return response.data.data;
    },

    async getPartyLedger(params?: IEquipmentReportFilterParams): Promise<IEquipmentPartyLedgerReport> {
        const response = await apiClient.get<IApiResponse<IEquipmentPartyLedgerReport>>(API_ENDPOINTS.EQUIPMENT_REPORT.PARTY_LEDGER, { params });
        return response.data.data;
    },

    async getDriverLedger(params?: IEquipmentReportFilterParams): Promise<IEquipmentDriverLedgerReport> {
        const response = await apiClient.get<IApiResponse<IEquipmentDriverLedgerReport>>(API_ENDPOINTS.EQUIPMENT_REPORT.DRIVER_LEDGER, { params });
        return response.data.data;
    },
};
