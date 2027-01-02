import type { CROP_TYPE, MANDI_PRICE_UNIT, MANDI_SYNC_STATUS, MANDI_SYNC_TRIGGER } from "../constants/app";
import type { commonAttributes } from "./commonInterface";

export interface IMandiYardAttributes extends commonAttributes {
    id?: string;
    name: string;
    normalizedName: string;
    nameGujarati?: string | null;
    district: string;
    normalizedDistrict: string;
    districtGujarati?: string | null;
    state: string;
    stateCode?: string | null;
    marketCode?: string | null;
    isActive: boolean;
    source: string;
}

export interface IMandiCommodityAttributes extends commonAttributes {
    id?: string;
    name: string;
    normalizedName: string;
    nameGujarati?: string | null;
    category: string;
    categoryGujarati?: string | null;
    cropCode?: CROP_TYPE | null;
    aliases: string[];
    sourceCommodityName: string;
    isActive: boolean;
}

export interface IMandiPriceAttributes extends commonAttributes {
    id?: string;
    yardId: string;
    commodityId: string;
    variety: string;
    normalizedVariety: string;
    grade: string;
    normalizedGrade: string;
    arrivalDate: Date;
    arrivalDateStr: string;
    minPricePerQuintal: number;
    maxPricePerQuintal: number;
    modalPricePerQuintal: number;
    arrivalQuantity?: number | null;
    source: string;
    sourceResourceId: string;
    sourceRecordId?: string | null;
    fetchedAt: Date;
}

export interface IMandiSyncLogAttributes extends commonAttributes {
    id?: string;
    resourceId: string;
    triggerType: MANDI_SYNC_TRIGGER;
    triggeredByUserId?: string | null;
    startedAt: Date;
    completedAt?: Date | null;
    status: MANDI_SYNC_STATUS;
    totalFetched: number;
    totalInserted: number;
    totalUpdated: number;
    totalSkipped: number;
    errorMessage?: string | null;
}

export interface IUserMandiPreferenceAttributes extends commonAttributes {
    id?: string;
    userId: string;
    favoriteYardIds: string[];
    favoriteCommodityIds: string[];
    preferredUnit: MANDI_PRICE_UNIT;
}
