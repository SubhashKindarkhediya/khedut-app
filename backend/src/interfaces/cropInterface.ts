import type { AREA_UNIT, CROP_STATUS, CROP_TYPE, SEASON_TYPE } from "../constants/app";
import type { commonAttributes } from "./commonInterface";

export interface ICropAttributes extends commonAttributes {
    id: string;
    userId: string;
    farmId: string;
    farmYearId: string;
    seasonType: SEASON_TYPE;
    seasons: SEASON_TYPE[];
    cropCode: CROP_TYPE;
    cropName: string;
    variety?: string | null;
    areaValue?: number | string | null;
    areaUnit: AREA_UNIT;
    sowingDate?: string | null;
    harvestDate?: string | null;
    status: CROP_STATUS;
    isIntercrop: boolean;
    parentCropId?: string | null;
    notes?: string | null;
}
