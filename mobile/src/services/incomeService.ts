import { apiClient } from "../configs/apiClient";
import { API_ENDPOINTS } from "../constants";
import type { IApiResponse, ICreateIncomePayload, IIncome, IIncomeFilterParams, IUpdateIncomePayload } from "../types";

export const incomeService = {
    async getAll(params?: IIncomeFilterParams): Promise<IIncome[]> {
        const response = await apiClient.get<IApiResponse<IIncome[]>>(API_ENDPOINTS.INCOME.BASE, {
            params: {
                sort: "-incomeDate,-createdAt",
                includeDetails: true,
                ...params,
            },
        });
        return response.data.data;
    },

    async getById(id: string): Promise<IIncome> {
        const response = await apiClient.get<IApiResponse<IIncome>>(API_ENDPOINTS.INCOME.BY_ID(id), {
            params: { includeDetails: true },
        });
        return response.data.data;
    },

    async create(payload: ICreateIncomePayload): Promise<IIncome> {
        const response = await apiClient.post<IApiResponse<IIncome>>(API_ENDPOINTS.INCOME.BASE, payload);
        return response.data.data;
    },

    async update(id: string, payload: IUpdateIncomePayload): Promise<IIncome | null> {
        const response = await apiClient.put<IApiResponse<IIncome | null>>(API_ENDPOINTS.INCOME.BY_ID(id), payload);
        return response.data.data;
    },

    async remove(id: string): Promise<{ deletedCount: number }> {
        const response = await apiClient.delete<IApiResponse<{ deletedCount: number }>>(API_ENDPOINTS.INCOME.BY_ID(id));
        return response.data.data;
    },
};
