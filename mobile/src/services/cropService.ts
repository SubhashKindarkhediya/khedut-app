import { apiClient } from "../configs/apiClient";
import { API_ENDPOINTS, type CROP_STATUS, type SEASON_TYPE } from "../constants";
import type { IApiResponse, ICreateCropPayload, ICrop, IUpdateCropPayload } from "../types";

export const cropService = {
    async getAll(params?: { farmYearId?: string; farmId?: string; seasonType?: SEASON_TYPE; status?: CROP_STATUS }): Promise<ICrop[]> {
        const response = await apiClient.get<IApiResponse<ICrop[]>>(API_ENDPOINTS.CROP.BASE, {
            params,
        });
        return response.data.data;
    },

    async getById(id: string): Promise<ICrop> {
        const response = await apiClient.get<IApiResponse<ICrop>>(API_ENDPOINTS.CROP.BY_ID(id), {
            params: { includeDetails: false },
        });
        return response.data.data;
    },

    async create(payload: ICreateCropPayload): Promise<ICrop> {
        const response = await apiClient.post<IApiResponse<ICrop>>(API_ENDPOINTS.CROP.BASE, payload);
        return response.data.data;
    },

    async update(id: string, payload: IUpdateCropPayload): Promise<ICrop | null> {
        const response = await apiClient.put<IApiResponse<ICrop | null>>(API_ENDPOINTS.CROP.BY_ID(id), payload);
        return response.data.data;
    },

    async remove(id: string): Promise<{ deletedCount: number }> {
        const response = await apiClient.delete<IApiResponse<{ deletedCount: number }>>(API_ENDPOINTS.CROP.BY_ID(id));
        return response.data.data;
    },
};
