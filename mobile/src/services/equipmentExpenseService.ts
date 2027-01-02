import { apiClient } from "../configs/apiClient";
import { API_ENDPOINTS, type EQUIPMENT_EXPENSE_CATEGORY, type PAYMENT_STATUS } from "../constants";
import type { IApiResponse, ICreateEquipmentExpensePayload, IEquipmentExpense, IUpdateEquipmentExpensePayload } from "../types";

export const equipmentExpenseService = {
    async getAll(params?: {
        equipmentId?: string;
        category?: EQUIPMENT_EXPENSE_CATEGORY;
        contactId?: string;
        paymentStatus?: PAYMENT_STATUS;
        farmYearId?: string;
        startDate?: string;
        endDate?: string;
        search?: string;
    }): Promise<IEquipmentExpense[]> {
        const response = await apiClient.get<IApiResponse<IEquipmentExpense[]>>(API_ENDPOINTS.EQUIPMENT_EXPENSE.BASE, { params });
        return response.data.data;
    },

    async getById(id: string): Promise<IEquipmentExpense> {
        const response = await apiClient.get<IApiResponse<IEquipmentExpense>>(API_ENDPOINTS.EQUIPMENT_EXPENSE.BY_ID(id));
        return response.data.data;
    },

    async create(payload: ICreateEquipmentExpensePayload): Promise<IEquipmentExpense> {
        const response = await apiClient.post<IApiResponse<IEquipmentExpense>>(API_ENDPOINTS.EQUIPMENT_EXPENSE.BASE, payload);
        return response.data.data;
    },

    async update(id: string, payload: IUpdateEquipmentExpensePayload): Promise<IEquipmentExpense | null> {
        const response = await apiClient.put<IApiResponse<IEquipmentExpense | null>>(API_ENDPOINTS.EQUIPMENT_EXPENSE.BY_ID(id), payload);
        return response.data.data;
    },

    async remove(id: string): Promise<{ deletedCount: number }> {
        const response = await apiClient.delete<IApiResponse<{ deletedCount: number }>>(API_ENDPOINTS.EQUIPMENT_EXPENSE.BY_ID(id));
        return response.data.data;
    },
};
