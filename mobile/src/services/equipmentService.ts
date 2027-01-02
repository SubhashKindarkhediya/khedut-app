import { apiClient } from "../configs/apiClient";
import { API_ENDPOINTS, type COMMON_STATUS, type EQUIPMENT_CATEGORY } from "../constants";
import type { IApiResponse, ICreateEquipmentPayload, IEquipment, IUpdateEquipmentPayload } from "../types";

export const equipmentService = {
    async getAll(params?: { category?: EQUIPMENT_CATEGORY; status?: COMMON_STATUS; search?: string }): Promise<IEquipment[]> {
        const response = await apiClient.get<IApiResponse<IEquipment[]>>(API_ENDPOINTS.EQUIPMENT.BASE, { params });
        return response.data.data;
    },

    async getById(id: string): Promise<IEquipment> {
        const response = await apiClient.get<IApiResponse<IEquipment>>(API_ENDPOINTS.EQUIPMENT.BY_ID(id));
        return response.data.data;
    },

    async create(payload: ICreateEquipmentPayload): Promise<IEquipment> {
        const response = await apiClient.post<IApiResponse<IEquipment>>(API_ENDPOINTS.EQUIPMENT.BASE, payload);
        return response.data.data;
    },

    async update(id: string, payload: IUpdateEquipmentPayload): Promise<IEquipment | null> {
        const response = await apiClient.put<IApiResponse<IEquipment | null>>(API_ENDPOINTS.EQUIPMENT.BY_ID(id), payload);
        return response.data.data;
    },

    async remove(id: string): Promise<{ deletedCount: number }> {
        const response = await apiClient.delete<IApiResponse<{ deletedCount: number }>>(API_ENDPOINTS.EQUIPMENT.BY_ID(id));
        return response.data.data;
    },
};
