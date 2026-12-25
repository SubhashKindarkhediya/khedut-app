import type { AREA_UNIT, COMMON_STATUS, LAND_TYPE } from "../constants/app";
import type { ICommonTimestamps } from "./commonType";

export interface IFarm extends ICommonTimestamps {
    id: string;
    userId: string;
    name: string;
    landType: LAND_TYPE;
    areaValue: number | string;
    areaUnit: AREA_UNIT;
    pincode?: string | null;
    state?: string | null;
    district?: string | null;
    taluka?: string | null;
    village?: string | null;
    surveyNo?: string | null;
    khataNo?: string | null;
    notes?: string | null;
    closedFarmYearIds?: string[];
    status: COMMON_STATUS;
}

export interface ICreateFarmPayload {
    name: string;
    landType: LAND_TYPE;
    areaValue: number;
    areaUnit: AREA_UNIT;
    pincode?: string | null;
    state?: string | null;
    district?: string | null;
    taluka?: string | null;
    village?: string | null;
    surveyNo?: string | null;
    khataNo?: string | null;
    notes?: string | null;
}

export interface IUpdateFarmPayload extends Partial<ICreateFarmPayload> {
    status?: COMMON_STATUS;
}
