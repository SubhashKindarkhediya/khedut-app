import { apiClient } from "../configs/apiClient";
import { API_ENDPOINTS } from "../constants";
import type { IApiResponse, ICreateSettlementPayload, IExpense, IPartnerSettlement, ISettlementCalculationResponse, ISyncLeaseRentPayload, IUpdateSettlementPayload } from "../types";

export const settlementService = {
    async calculate(params: { farmId: string; farmYearId: string; cropId?: string }): Promise<ISettlementCalculationResponse> {
        const response = await apiClient.get<IApiResponse<ISettlementCalculationResponse>>(API_ENDPOINTS.SETTLEMENT.CALCULATE, {
            params,
        });
        return response.data.data;
    },

    async getAll(params?: { farmYearId?: string; farmId?: string; cropId?: string; sort?: string }): Promise<IPartnerSettlement[]> {
        const response = await apiClient.get<IApiResponse<IPartnerSettlement[]>>(API_ENDPOINTS.SETTLEMENT.BASE, {
            params: {
                sort: "-settledOn,-createdAt",
                ...params,
            },
        });
        return response.data.data;
    },

    async create(payload: ICreateSettlementPayload): Promise<IPartnerSettlement> {
        const response = await apiClient.post<IApiResponse<IPartnerSettlement>>(API_ENDPOINTS.SETTLEMENT.BASE, payload);
        return response.data.data;
    },

    async update(id: string, payload: IUpdateSettlementPayload): Promise<IPartnerSettlement | null> {
        const response = await apiClient.put<IApiResponse<IPartnerSettlement | null>>(API_ENDPOINTS.SETTLEMENT.BY_ID(id), payload);
        return response.data.data;
    },

    async remove(id: string): Promise<{ deletedCount: number }> {
        const response = await apiClient.delete<IApiResponse<{ deletedCount: number }>>(API_ENDPOINTS.SETTLEMENT.BY_ID(id));
        return response.data.data;
    },

    async syncLeaseRent(payload: ISyncLeaseRentPayload): Promise<IExpense | null> {
        const response = await apiClient.post<IApiResponse<IExpense | null>>(API_ENDPOINTS.SETTLEMENT.SYNC_LEASE_RENT, payload);
        return response.data.data;
    },
};
