import type { AREA_UNIT, CROP_STATUS, CROP_TYPE, SEASON_TYPE } from "../constants/app";
import type { ICommonTimestamps } from "./commonType";

export interface ICrop extends ICommonTimestamps {
    id: string;
    userId: string;
    farmId: string;
    farmYearId: string;
    seasonType: SEASON_TYPE;
    seasons?: SEASON_TYPE[];
    cropCode: CROP_TYPE;
    cropName: string;
    variety?: string | null;
    areaValue?: number | string | null;
    areaUnit: AREA_UNIT;
    sowingDate?: string | null;
    harvestDate?: string | null;
    status: CROP_STATUS;
    isIntercrop?: boolean;
    parentCropId?: string | null;
    parentCrop?: {
        id: string;
        cropName: string;
        cropCode: CROP_TYPE;
    } | null;
    notes?: string | null;
}

export interface ICreateCropPayload {
    farmId: string;
    farmYearId: string;
    seasonType?: SEASON_TYPE;
    seasons: SEASON_TYPE[];
    cropCode?: CROP_TYPE;
    cropName: string;
    variety?: string | null;
    areaValue?: number | null;
    areaUnit?: AREA_UNIT;
    sowingDate?: string | null;
    harvestDate?: string | null;
    status?: CROP_STATUS;
    isIntercrop?: boolean;
    parentCropId?: string | null;
    notes?: string | null;
}

export interface IUpdateCropPayload extends Partial<ICreateCropPayload> {}
