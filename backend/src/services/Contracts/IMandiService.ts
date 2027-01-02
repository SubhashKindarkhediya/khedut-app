import type { MANDI_PRICE_UNIT } from "../../constants/app";
import type { IUserMandiPreferenceAttributes } from "../../interfaces";
import type {
    TMandiCommoditiesQuery,
    TMandiCommoditySummary,
    TMandiCompareQuery,
    TMandiCompareResponse,
    TMandiDistrictItem,
    TMandiHistoryQuery,
    TMandiPriceHistoryResponse,
    TMandiPriceListItem,
    TMandiPricesByYardsQuery,
    TMandiUpdatePreferencesPayload,
    TMandiYardPricesResponse,
    TMandiYardSummary,
    TMandiYardsQuery,
    TPaginatedResult,
} from "../../types";

export interface IMandiService {
    getDistricts(userId: string): Promise<TMandiDistrictItem[]>;
    getYards(query: TMandiYardsQuery, userId: string): Promise<TMandiYardSummary[]>;
    getYardById(yardId: string, userId: string): Promise<TMandiYardSummary>;
    getCommodities(query: TMandiCommoditiesQuery, userId: string): Promise<TMandiCommoditySummary[]>;
    getCommodityCategories(): Promise<Array<{ category: string; categoryGujarati: string; count: number }>>;
    getPricesByYards(
        query: TMandiPricesByYardsQuery,
        userId: string,
    ): Promise<
        TPaginatedResult<TMandiPriceListItem> & {
            unit: MANDI_PRICE_UNIT;
            unitLabelGujarati: string;
            latestArrivalDate: string | null;
            isShowingFallbackLatest: boolean;
            statusMessage: string | null;
            attribution: string;
        }
    >;
    getYardPrices(yardId: string, query: { date?: string; unit?: MANDI_PRICE_UNIT; search?: string }, userId: string): Promise<TMandiYardPricesResponse>;
    compareCommodityPrices(
        commodityId: string,
        query: TMandiCompareQuery,
        userId: string,
    ): Promise<TMandiCompareResponse & { pagination: { totalRecords: number; totalPages: number; currentPage: number; limit: number } }>;
    getPriceHistory(query: TMandiHistoryQuery, userId: string): Promise<TMandiPriceHistoryResponse>;
    getMyCropPrices(
        userId: string,
        unit?: MANDI_PRICE_UNIT,
    ): Promise<{ crops: TMandiCommoditySummary[]; unit: MANDI_PRICE_UNIT; unitLabelGujarati: string; records: TMandiPriceListItem[]; attribution: string }>;
    getPreferences(userId: string): Promise<IUserMandiPreferenceAttributes>;
    updatePreferences(userId: string, payload: TMandiUpdatePreferencesPayload): Promise<IUserMandiPreferenceAttributes>;
    toggleFavoriteYard(userId: string, yardId: string): Promise<IUserMandiPreferenceAttributes>;
    toggleFavoriteCommodity(userId: string, commodityId: string): Promise<IUserMandiPreferenceAttributes>;
}
