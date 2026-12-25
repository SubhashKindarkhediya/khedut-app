import { apiClient } from "../configs/apiClient";
import { API_ENDPOINTS } from "../constants";
import type { IApiResponse, ICreateLabourPayload, ILabourEntry, ILabourFilterParams, IUpdateLabourPayload } from "../types";

export const labourService = {
    async getAll(params?: ILabourFilterParams): Promise<ILabourEntry[]> {
        const response = await apiClient.get<IApiResponse<ILabourEntry[]>>(API_ENDPOINTS.LABOUR.BASE, {
            params: {
                sort: "-workDate,-createdAt",
                includeDetails: true,
                ...params,
            },
        });
        return response.data.data;
    },

    async getById(id: string): Promise<ILabourEntry> {
        const response = await apiClient.get<IApiResponse<ILabourEntry>>(API_ENDPOINTS.LABOUR.BY_ID(id), {
            params: { includeDetails: true },
        });
        return response.data.data;
    },

    async create(payload: ICreateLabourPayload): Promise<ILabourEntry> {
        const response = await apiClient.post<IApiResponse<ILabourEntry>>(API_ENDPOINTS.LABOUR.BASE, payload);
        return response.data.data;
    },

    async update(id: string, payload: IUpdateLabourPayload): Promise<ILabourEntry | null> {
        const response = await apiClient.put<IApiResponse<ILabourEntry | null>>(API_ENDPOINTS.LABOUR.BY_ID(id), payload);
        return response.data.data;
    },

    async remove(id: string): Promise<{ deletedCount: number }> {
        const response = await apiClient.delete<IApiResponse<{ deletedCount: number }>>(API_ENDPOINTS.LABOUR.BY_ID(id));
        return response.data.data;
    },
};
