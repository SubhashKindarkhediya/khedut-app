import { apiClient } from "../configs/apiClient";
import { API_ENDPOINTS } from "../constants";
import type { IApiResponse, ICreatePaymentPayload, IPayment, IUpdatePaymentPayload } from "../types";

export const paymentService = {
    async create(payload: ICreatePaymentPayload): Promise<IPayment> {
        const response = await apiClient.post<IApiResponse<IPayment>>(API_ENDPOINTS.PAYMENT.BASE, payload);
        return response.data.data;
    },

    async update(id: string, payload: IUpdatePaymentPayload): Promise<IPayment | null> {
        const response = await apiClient.put<IApiResponse<IPayment | null>>(API_ENDPOINTS.PAYMENT.BY_ID(id), payload);
        return response.data.data;
    },

    async remove(id: string): Promise<{ deletedCount: number }> {
        const response = await apiClient.delete<IApiResponse<{ deletedCount: number }>>(API_ENDPOINTS.PAYMENT.BY_ID(id));
        return response.data.data;
    },
};
