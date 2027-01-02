import type { CROP_TYPE, MANDI_PRICE_UNIT, MANDI_SORT_BY, MANDI_SORT_ORDER } from "@/constants";

export interface IMandiDistrictItem {
    district: string;
    districtGujarati: string | null;
    yardsCount: number;
    isMyDistrict: boolean;
    isNearbyDistrict: boolean;
    distanceTier: 0 | 1 | 2;
}

export interface IMandiYardSummary {
    id: string;
    name: string;
    nameGujarati: string | null;
    district: string;
    districtGujarati: string | null;
    state: string;
    marketCode: string | null;
    isMyDistrict: boolean;
    isNearbyDistrict: boolean;
    isHighlightYard: boolean;
    isFavorite: boolean;
    latestArrivalDate: string | null;
    commoditiesCount: number;
    searchTerms?: string[];
}

export interface IMandiCommoditySummary {
    id: string;
    name: string;
    nameGujarati: string | null;
    category: string;
    categoryGujarati: string | null;
    cropCode: CROP_TYPE | null;
    isMyCrop: boolean;
    isFavorite: boolean;
    searchTerms?: string[];
}

export interface IMandiCategoryItem {
    category: string;
    categoryGujarati: string;
    count: number;
}

export interface IMandiConvertedPrice {
    unit: MANDI_PRICE_UNIT;
    unitLabel: string;
    unitLabelGujarati: string;
    minPrice: number;
    maxPrice: number;
    modalPrice: number;
    minPricePerQuintal: number;
    maxPricePerQuintal: number;
    modalPricePerQuintal: number;
}

export interface IMandiPriceListItem {
    id: string;
    yardId: string;
    yardName: string;
    yardNameGujarati: string | null;
    district: string;
    districtGujarati: string | null;
    commodityId: string;
    commodityName: string;
    commodityNameGujarati: string | null;
    category: string;
    categoryGujarati: string | null;
    isMyCrop?: boolean;
    variety: string;
    grade: string;
    arrivalDate: string;
    isTodayPrice: boolean;
    priceStatusLabel: string;
    arrivalQuantity: number | null;
    prices: IMandiConvertedPrice;
    previousComparableDate: string | null;
    priceChange: number | null;
    priceChangePercent: number | null;
    fetchedAt: string;
    source: string;
    attribution: string;
    searchTerms?: string[];
}

export interface IMandiYardPricesResponse {
    yard: IMandiYardSummary;
    requestedDate: string | null;
    latestArrivalDate: string | null;
    isShowingFallbackLatest: boolean;
    statusMessage: string | null;
    unit: MANDI_PRICE_UNIT;
    unitLabelGujarati: string;
    attribution: string;
    records: IMandiPriceListItem[];
}

export interface IMandiCompareResponse {
    commodity: IMandiCommoditySummary;
    unit: MANDI_PRICE_UNIT;
    unitLabelGujarati: string;
    latestArrivalDate: string | null;
    isShowingFallbackLatest: boolean;
    statusMessage: string | null;
    availableVarieties: string[];
    availableGrades: string[];
    attribution: string;
    records: IMandiPriceListItem[];
    pagination: {
        totalRecords: number;
        totalPages: number;
        currentPage: number;
        limit: number;
    };
}

export interface IMandiTrendPoint {
    arrivalDate: string;
    minPrice: number;
    maxPrice: number;
    modalPrice: number;
    minPricePerQuintal: number;
    maxPricePerQuintal: number;
    modalPricePerQuintal: number;
    variety: string;
    grade: string;
}

export interface IMandiPriceHistoryResponse {
    yard: IMandiYardSummary;
    commodity: IMandiCommoditySummary;
    variety: string | null;
    grade: string | null;
    unit: MANDI_PRICE_UNIT;
    unitLabelGujarati: string;
    hasEnoughData: boolean;
    insufficientDataMessage: string | null;
    latest: IMandiTrendPoint | null;
    previous: IMandiTrendPoint | null;
    changeAmount: number | null;
    changePercent: number | null;
    sevenDayAvgModal: number | null;
    thirtyDayAvgModal: number | null;
    sevenDaySeries: IMandiTrendPoint[];
    thirtyDaySeries: IMandiTrendPoint[];
    attribution: string;
}

export interface IMandiMyCropsResponse {
    crops: IMandiCommoditySummary[];
    unit: MANDI_PRICE_UNIT;
    unitLabelGujarati: string;
    records: IMandiPriceListItem[];
    attribution: string;
}

export interface IMandiPreferences {
    id?: string;
    userId: string;
    favoriteYardIds: string[];
    favoriteCommodityIds: string[];
    preferredUnit: MANDI_PRICE_UNIT;
}

export interface IMandiCompareFilterParams {
    date?: string;
    district?: string;
    variety?: string;
    grade?: string;
    unit?: MANDI_PRICE_UNIT;
    sortBy?: MANDI_SORT_BY;
    sortOrder?: MANDI_SORT_ORDER;
    page?: number;
    limit?: number;
}
