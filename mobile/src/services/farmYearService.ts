import { apiClient } from "../configs/apiClient";
import { API_ENDPOINTS } from "../constants";
import type { IApiResponse, ICreateFarmYearPayload, IFarmYear } from "../types";

export const farmYearService = {
    async getAll(): Promise<IFarmYear[]> {
        const response = await apiClient.get<IApiResponse<IFarmYear[]>>(API_ENDPOINTS.FARM_YEAR.BASE);
        return response.data.data;
    },

    async create(payload: ICreateFarmYearPayload): Promise<IFarmYear> {
        const response = await apiClient.post<IApiResponse<IFarmYear>>(API_ENDPOINTS.FARM_YEAR.BASE, payload);
        return response.data.data;
    },

    async setCurrent(farmYearId: string): Promise<IFarmYear | null> {
        const response = await apiClient.put<IApiResponse<IFarmYear | null>>(API_ENDPOINTS.FARM_YEAR.BY_ID(farmYearId), {
            isCurrent: true,
        });
        return response.data.data;
    },
};
