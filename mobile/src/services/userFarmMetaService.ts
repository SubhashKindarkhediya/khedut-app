import { apiClient } from "../configs/apiClient";
import { API_ENDPOINTS, DEFAULT_COUNTRY_CODE, type META_APPROVAL_STATUS } from "../constants";
import type { IApiResponse, ICarryForwardYearPayload, ICarryForwardYearResult, ICreateUserFarmMetaPayload, IUpdateUserFarmMetaPayload, IUserFarmMeta } from "../types";

export const userFarmMetaService = {
    async getAll(params: { farmId?: string; farmYearId?: string; status?: META_APPROVAL_STATUS }): Promise<IUserFarmMeta[]> {
        const response = await apiClient.get<IApiResponse<IUserFarmMeta[]>>(API_ENDPOINTS.USER_FARM_META.BASE, {
            params,
        });
        return response.data.data;
    },

    async create(payload: ICreateUserFarmMetaPayload): Promise<IUserFarmMeta> {
        const response = await apiClient.post<IApiResponse<IUserFarmMeta>>(API_ENDPOINTS.USER_FARM_META.BASE, {
            ...payload,
            ...(payload.contactPhone ? { contactCountryCode: payload.contactCountryCode || DEFAULT_COUNTRY_CODE } : {}),
        });
        return response.data.data;
    },

    async update(id: string, payload: IUpdateUserFarmMetaPayload): Promise<IUserFarmMeta | null> {
        const response = await apiClient.put<IApiResponse<IUserFarmMeta | null>>(API_ENDPOINTS.USER_FARM_META.BY_ID(id), payload);
        return response.data.data;
    },

    async updateStatus(id: string, status: META_APPROVAL_STATUS): Promise<IUserFarmMeta | null> {
        const response = await apiClient.patch<IApiResponse<IUserFarmMeta | null>>(API_ENDPOINTS.USER_FARM_META.STATUS(id), {
            status,
        });
        return response.data.data;
    },

    async carryForwardYear(payload: ICarryForwardYearPayload): Promise<ICarryForwardYearResult> {
        const response = await apiClient.post<IApiResponse<ICarryForwardYearResult>>(API_ENDPOINTS.USER_FARM_META.CARRY_FORWARD_YEAR, payload);
        return response.data.data;
    },

    async remove(id: string): Promise<{ deletedCount: number }> {
        const response = await apiClient.delete<IApiResponse<{ deletedCount: number }>>(API_ENDPOINTS.USER_FARM_META.BY_ID(id));
        return response.data.data;
    },
};
