import type { CROP_TYPE, MANDI_PRICE_UNIT, MANDI_SORT_BY, MANDI_SORT_ORDER, MANDI_SYNC_STATUS, MANDI_SYNC_TRIGGER } from "../constants/app";

export type TMandiUnitLabel = {
    unit: MANDI_PRICE_UNIT;
    label: string;
    labelGujarati: string;
    kgFactor: number;
};

export type TRawAgmarknetRecord = {
    state: string;
    district: string;
    market: string;
    commodity: string;
    variety: string;
    grade: string;
    arrivalDateStr: string;
    arrivalDate: Date;
    minPricePerQuintal: number;
    maxPricePerQuintal: number;
    modalPricePerQuintal: number;
    arrivalQuantity: number | null;
    sourceResourceId: string;
    sourceRecordId: string | null;
};

export type TMandiConvertedPrice = {
    unit: MANDI_PRICE_UNIT;
    unitLabel: string;
    unitLabelGujarati: string;
    minPrice: number;
    maxPrice: number;
    modalPrice: number;
    minPricePerQuintal: number;
    maxPricePerQuintal: number;
    modalPricePerQuintal: number;
};

export type TMandiYardSummary = {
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
    searchTerms: string[];
};

export type TMandiCommoditySummary = {
    id: string;
    name: string;
    nameGujarati: string | null;
    category: string;
    categoryGujarati: string | null;
    cropCode: CROP_TYPE | null;
    isMyCrop: boolean;
    isFavorite: boolean;
    searchTerms: string[];
};

export type TMandiPriceListItem = {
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
    isMyCrop: boolean;
    variety: string;
    grade: string;
    arrivalDate: string;
    isTodayPrice: boolean;
    priceStatusLabel: string;
    arrivalQuantity: number | null;
    prices: TMandiConvertedPrice;
    previousComparableDate: string | null;
    priceChange: number | null;
    priceChangePercent: number | null;
    fetchedAt: string;
    source: string;
    attribution: string;
    searchTerms: string[];
};

export type TMandiYardPricesResponse = {
    yard: TMandiYardSummary;
    requestedDate: string | null;
    latestArrivalDate: string | null;
    isShowingFallbackLatest: boolean;
    statusMessage: string | null;
    unit: MANDI_PRICE_UNIT;
    unitLabelGujarati: string;
    attribution: string;
    records: TMandiPriceListItem[];
};

export type TMandiCompareResponse = {
    commodity: TMandiCommoditySummary;
    unit: MANDI_PRICE_UNIT;
    unitLabelGujarati: string;
    latestArrivalDate: string | null;
    isShowingFallbackLatest: boolean;
    statusMessage: string | null;
    availableVarieties: string[];
    availableGrades: string[];
    attribution: string;
    records: TMandiPriceListItem[];
};

export type TMandiTrendPoint = {
    arrivalDate: string;
    minPrice: number;
    maxPrice: number;
    modalPrice: number;
    minPricePerQuintal: number;
    maxPricePerQuintal: number;
    modalPricePerQuintal: number;
    variety: string;
    grade: string;
};

export type TMandiPriceHistoryResponse = {
    yard: TMandiYardSummary;
    commodity: TMandiCommoditySummary;
    variety: string | null;
    grade: string | null;
    unit: MANDI_PRICE_UNIT;
    unitLabelGujarati: string;
    hasEnoughData: boolean;
    insufficientDataMessage: string | null;
    latest: TMandiTrendPoint | null;
    previous: TMandiTrendPoint | null;
    changeAmount: number | null;
    changePercent: number | null;
    sevenDayAvgModal: number | null;
    thirtyDayAvgModal: number | null;
    sevenDaySeries: TMandiTrendPoint[];
    thirtyDaySeries: TMandiTrendPoint[];
    attribution: string;
};

export type TMandiYardsQuery = {
    district?: string;
    search?: string;
    onlyFavorites?: boolean;
};

export type TMandiDistrictItem = {
    district: string;
    districtGujarati: string | null;
    yardsCount: number;
    isMyDistrict: boolean;
    isNearbyDistrict: boolean;
    distanceTier: 0 | 1 | 2;
};

export type TMandiCommoditiesQuery = {
    category?: string;
    search?: string;
    onlyFavorites?: boolean;
};

export type TMandiPricesByYardsQuery = {
    district?: string;
    date?: string;
    commodity?: string;
    unit?: MANDI_PRICE_UNIT;
    search?: string;
    page?: number;
    limit?: number;
};

export type TMandiCompareQuery = {
    date?: string;
    district?: string;
    variety?: string;
    grade?: string;
    unit?: MANDI_PRICE_UNIT;
    sortBy?: MANDI_SORT_BY;
    sortOrder?: MANDI_SORT_ORDER;
    page?: number;
    limit?: number;
};

export type TMandiHistoryQuery = {
    yardId: string;
    commodityId: string;
    fromDate?: string;
    toDate?: string;
    variety?: string;
    grade?: string;
    unit?: MANDI_PRICE_UNIT;
};

export type TMandiUpdatePreferencesPayload = {
    preferredUnit?: MANDI_PRICE_UNIT;
    favoriteYardIds?: string[];
    favoriteCommodityIds?: string[];
};

export type TMandiSyncTriggerPayload = {
    resourceId?: string;
    arrivalDate?: string;
    backfillDays?: number;
};

export type TMandiSyncResult = {
    syncLogId: string;
    resourceId: string;
    triggerType: MANDI_SYNC_TRIGGER;
    status: MANDI_SYNC_STATUS;
    startedAt: string;
    completedAt: string;
    totalFetched: number;
    totalInserted: number;
    totalUpdated: number;
    totalSkipped: number;
    errorMessage: string | null;
};
