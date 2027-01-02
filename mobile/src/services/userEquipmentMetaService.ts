import { apiClient } from "../configs/apiClient";
import { API_ENDPOINTS, type COMMON_STATUS, type EQUIPMENT_META_TYPE } from "../constants";
import type { IApiResponse, ICreateUserEquipmentMetaPayload, IUpdateUserEquipmentMetaPayload, IUserEquipmentMeta } from "../types";

export const userEquipmentMetaService = {
    async getAll(params?: { equipmentId?: string; farmYearId?: string; metaType?: EQUIPMENT_META_TYPE; isActive?: COMMON_STATUS }): Promise<IUserEquipmentMeta[]> {
        const response = await apiClient.get<IApiResponse<IUserEquipmentMeta[]>>(API_ENDPOINTS.USER_EQUIPMENT_META.BASE, { params });
        return response.data.data;
    },

    async getContext(params: { equipmentId: string; farmYearId?: string; metaType?: EQUIPMENT_META_TYPE; isActive?: COMMON_STATUS }): Promise<{
        fromCache: boolean;
        records: IUserEquipmentMeta[];
    }> {
        const response = await apiClient.get<IApiResponse<{ fromCache: boolean; records: IUserEquipmentMeta[] }>>(API_ENDPOINTS.USER_EQUIPMENT_META.CONTEXT, { params });
        return response.data.data;
    },

    async create(payload: ICreateUserEquipmentMetaPayload): Promise<IUserEquipmentMeta> {
        const response = await apiClient.post<IApiResponse<IUserEquipmentMeta>>(API_ENDPOINTS.USER_EQUIPMENT_META.BASE, payload);
        return response.data.data;
    },

    async update(id: string, payload: IUpdateUserEquipmentMetaPayload): Promise<IUserEquipmentMeta | null> {
        const response = await apiClient.put<IApiResponse<IUserEquipmentMeta | null>>(API_ENDPOINTS.USER_EQUIPMENT_META.BY_ID(id), payload);
        return response.data.data;
    },

    async remove(id: string): Promise<{ deletedCount: number }> {
        const response = await apiClient.delete<IApiResponse<{ deletedCount: number }>>(API_ENDPOINTS.USER_EQUIPMENT_META.BY_ID(id));
        return response.data.data;
    },
};
