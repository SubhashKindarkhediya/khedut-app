import { apiClient } from "../configs/apiClient";
import { API_ENDPOINTS } from "../constants";
import type { IApiResponse, ICreateExpensePayload, IExpense, IExpenseFilterParams, IUpdateExpensePayload } from "../types";

export const expenseService = {
    async getAll(params?: IExpenseFilterParams): Promise<IExpense[]> {
        const response = await apiClient.get<IApiResponse<IExpense[]>>(API_ENDPOINTS.EXPENSE.BASE, {
            params: {
                sort: "-expenseDate,-createdAt",
                includeDetails: true,
                ...params,
            },
        });
        return response.data.data;
    },

    async getById(id: string): Promise<IExpense> {
        const response = await apiClient.get<IApiResponse<IExpense>>(API_ENDPOINTS.EXPENSE.BY_ID(id), {
            params: { includeDetails: true },
        });
        return response.data.data;
    },

    async create(payload: ICreateExpensePayload): Promise<IExpense> {
        const response = await apiClient.post<IApiResponse<IExpense>>(API_ENDPOINTS.EXPENSE.BASE, payload);
        return response.data.data;
    },

    async update(id: string, payload: IUpdateExpensePayload): Promise<IExpense | null> {
        const response = await apiClient.put<IApiResponse<IExpense | null>>(API_ENDPOINTS.EXPENSE.BY_ID(id), payload);
        return response.data.data;
    },

    async remove(id: string): Promise<{ deletedCount: number }> {
        const response = await apiClient.delete<IApiResponse<{ deletedCount: number }>>(API_ENDPOINTS.EXPENSE.BY_ID(id));
        return response.data.data;
    },
};
