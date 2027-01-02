import { apiClient } from "../configs/apiClient";
import { API_ENDPOINTS, type PAYMENT_STATUS } from "../constants";
import type { IApiResponse, ICreateEquipmentRentalPayload, IEquipmentRental, IUpdateEquipmentRentalPayload } from "../types";

export const equipmentRentalService = {
    async getAll(params?: {
        equipmentId?: string;
        partyContactId?: string;
        driverContactId?: string;
        paymentStatus?: PAYMENT_STATUS;
        farmYearId?: string;
        startDate?: string;
        endDate?: string;
        search?: string;
    }): Promise<IEquipmentRental[]> {
        const response = await apiClient.get<IApiResponse<IEquipmentRental[]>>(API_ENDPOINTS.EQUIPMENT_RENTAL.BASE, { params });
        return response.data.data;
    },

    async getById(id: string): Promise<IEquipmentRental> {
        const response = await apiClient.get<IApiResponse<IEquipmentRental>>(API_ENDPOINTS.EQUIPMENT_RENTAL.BY_ID(id));
        return response.data.data;
    },

    async create(payload: ICreateEquipmentRentalPayload): Promise<IEquipmentRental> {
        const response = await apiClient.post<IApiResponse<IEquipmentRental>>(API_ENDPOINTS.EQUIPMENT_RENTAL.BASE, payload);
        return response.data.data;
    },

    async update(id: string, payload: IUpdateEquipmentRentalPayload): Promise<IEquipmentRental | null> {
        const response = await apiClient.put<IApiResponse<IEquipmentRental | null>>(API_ENDPOINTS.EQUIPMENT_RENTAL.BY_ID(id), payload);
        return response.data.data;
    },

    async remove(id: string): Promise<{ deletedCount: number }> {
        const response = await apiClient.delete<IApiResponse<{ deletedCount: number }>>(API_ENDPOINTS.EQUIPMENT_RENTAL.BY_ID(id));
        return response.data.data;
    },
};
