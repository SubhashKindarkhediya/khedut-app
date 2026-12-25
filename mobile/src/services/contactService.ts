import { apiClient } from "../configs/apiClient";
import { API_ENDPOINTS, type CONTACT_TYPE, DEFAULT_COUNTRY_CODE } from "../constants";
import type { IApiResponse, IContact, ICreateContactPayload, IUpdateContactPayload } from "../types";

export const contactService = {
    async getAll(params?: { contactType?: CONTACT_TYPE; search?: string }): Promise<IContact[]> {
        const response = await apiClient.get<IApiResponse<IContact[]>>(API_ENDPOINTS.CONTACT.BASE, {
            params,
        });
        return response.data.data;
    },

    async getById(id: string): Promise<IContact> {
        const response = await apiClient.get<IApiResponse<IContact>>(API_ENDPOINTS.CONTACT.BY_ID(id));
        return response.data.data;
    },

    async create(payload: ICreateContactPayload): Promise<IContact> {
        const response = await apiClient.post<IApiResponse<IContact>>(API_ENDPOINTS.CONTACT.BASE, {
            ...payload,
            countryCode: payload.countryCode || DEFAULT_COUNTRY_CODE,
        });
        return response.data.data;
    },

    async update(id: string, payload: IUpdateContactPayload): Promise<IContact | null> {
        const response = await apiClient.put<IApiResponse<IContact | null>>(API_ENDPOINTS.CONTACT.BY_ID(id), payload);
        return response.data.data;
    },

    async remove(id: string): Promise<{ deletedCount: number }> {
        const response = await apiClient.delete<IApiResponse<{ deletedCount: number }>>(API_ENDPOINTS.CONTACT.BY_ID(id));
        return response.data.data;
    },
};
