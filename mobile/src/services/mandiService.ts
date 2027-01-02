import { apiClient } from "../configs/apiClient";
import { API_ENDPOINTS, type MANDI_PRICE_UNIT } from "../constants";
import type {
    IApiResponse,
    IMandiCategoryItem,
    IMandiCommoditySummary,
    IMandiCompareFilterParams,
    IMandiCompareResponse,
    IMandiDistrictItem,
    IMandiMyCropsResponse,
    IMandiPreferences,
    IMandiPriceHistoryResponse,
    IMandiYardPricesResponse,
    IMandiYardSummary,
} from "../types";

export const mandiService = {
    async getDistricts(): Promise<IMandiDistrictItem[]> {
        const response = await apiClient.get<IApiResponse<IMandiDistrictItem[]>>(API_ENDPOINTS.MANDI.DISTRICTS);
        return response.data.data;
    },

    async getYards(params?: { district?: string; search?: string; onlyFavorites?: boolean }): Promise<IMandiYardSummary[]> {
        const response = await apiClient.get<IApiResponse<IMandiYardSummary[]>>(API_ENDPOINTS.MANDI.YARDS, { params });
        return response.data.data;
    },

    async getYardPrices(yardId: string, params?: { date?: string; unit?: MANDI_PRICE_UNIT; search?: string }): Promise<IMandiYardPricesResponse> {
        const response = await apiClient.get<IApiResponse<IMandiYardPricesResponse>>(API_ENDPOINTS.MANDI.YARD_PRICES(yardId), { params });
        return response.data.data;
    },

    async getCommodities(params?: { category?: string; search?: string; onlyFavorites?: boolean }): Promise<IMandiCommoditySummary[]> {
        const response = await apiClient.get<IApiResponse<IMandiCommoditySummary[]>>(API_ENDPOINTS.MANDI.COMMODITIES, { params });
        return response.data.data;
    },

    async getCommodityCategories(): Promise<IMandiCategoryItem[]> {
        const response = await apiClient.get<IApiResponse<IMandiCategoryItem[]>>(API_ENDPOINTS.MANDI.CATEGORIES);
        return response.data.data;
    },

    async compareCommodityPrices(commodityId: string, params?: IMandiCompareFilterParams): Promise<IMandiCompareResponse> {
        const response = await apiClient.get<IApiResponse<IMandiCompareResponse>>(API_ENDPOINTS.MANDI.COMMODITY_COMPARE(commodityId), { params });
        return response.data.data;
    },

    async getPriceHistory(params: {
        yardId: string;
        commodityId: string;
        fromDate?: string;
        toDate?: string;
        variety?: string;
        grade?: string;
        unit?: MANDI_PRICE_UNIT;
    }): Promise<IMandiPriceHistoryResponse> {
        const response = await apiClient.get<IApiResponse<IMandiPriceHistoryResponse>>(API_ENDPOINTS.MANDI.PRICE_HISTORY, { params });
        return response.data.data;
    },

    async getMyCropsPrices(unit?: MANDI_PRICE_UNIT): Promise<IMandiMyCropsResponse> {
        const response = await apiClient.get<IApiResponse<IMandiMyCropsResponse>>(API_ENDPOINTS.MANDI.MY_CROPS_PRICES, {
            params: unit ? { unit } : undefined,
        });
        return response.data.data;
    },

    async getPreferences(): Promise<IMandiPreferences> {
        const response = await apiClient.get<IApiResponse<IMandiPreferences>>(API_ENDPOINTS.MANDI.PREFERENCES);
        return response.data.data;
    },

    async updatePreferences(payload: Partial<Pick<IMandiPreferences, "preferredUnit" | "favoriteYardIds" | "favoriteCommodityIds">>): Promise<IMandiPreferences> {
        const response = await apiClient.put<IApiResponse<IMandiPreferences>>(API_ENDPOINTS.MANDI.PREFERENCES, payload);
        return response.data.data;
    },

    async toggleFavoriteYard(yardId: string): Promise<IMandiPreferences> {
        const response = await apiClient.put<IApiResponse<IMandiPreferences>>(API_ENDPOINTS.MANDI.FAVORITE_YARD(yardId));
        return response.data.data;
    },

    async toggleFavoriteCommodity(commodityId: string): Promise<IMandiPreferences> {
        const response = await apiClient.put<IApiResponse<IMandiPreferences>>(API_ENDPOINTS.MANDI.FAVORITE_COMMODITY(commodityId));
        return response.data.data;
    },
};
