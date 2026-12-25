import { apiClient } from "../configs/apiClient";
import { API_ENDPOINTS, type LAND_TYPE } from "../constants";
import type { IApiResponse, ICreateFarmPayload, IFarm, IUpdateFarmPayload } from "../types";

export const farmService = {
    async getAll(params?: { landType?: LAND_TYPE; search?: string }): Promise<IFarm[]> {
        const response = await apiClient.get<IApiResponse<IFarm[]>>(API_ENDPOINTS.FARM.BASE, {
            params,
        });
        return response.data.data;
    },

    async getById(id: string): Promise<IFarm> {
        const response = await apiClient.get<IApiResponse<IFarm>>(API_ENDPOINTS.FARM.BY_ID(id));
        return response.data.data;
    },

    async create(payload: ICreateFarmPayload): Promise<IFarm> {
        const response = await apiClient.post<IApiResponse<IFarm>>(API_ENDPOINTS.FARM.BASE, payload);
        return response.data.data;
    },

    async update(id: string, payload: IUpdateFarmPayload): Promise<IFarm | null> {
        const response = await apiClient.put<IApiResponse<IFarm | null>>(API_ENDPOINTS.FARM.BY_ID(id), payload);
        return response.data.data;
    },

    async updateYearStatus(id: string, payload: { farmYearId: string; isClosed: boolean }): Promise<IFarm | null> {
        const response = await apiClient.patch<IApiResponse<IFarm | null>>(API_ENDPOINTS.FARM.YEAR_STATUS(id), payload);
        return response.data.data;
    },

    async remove(id: string): Promise<{ deletedCount: number }> {
        const response = await apiClient.delete<IApiResponse<{ deletedCount: number }>>(API_ENDPOINTS.FARM.BY_ID(id));
        return response.data.data;
    },
};
