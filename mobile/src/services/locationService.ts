import { apiClient } from "../configs/apiClient";
import { API_ENDPOINTS } from "../constants";
import type { IApiResponse, IPincodeLookupResponse } from "../types";

export const locationService = {
    async lookupByPincode(pincode: string): Promise<IPincodeLookupResponse> {
        const response = await apiClient.get<IApiResponse<IPincodeLookupResponse>>(API_ENDPOINTS.LOCATION.PINCODE(pincode));
        return response.data.data;
    },
};
