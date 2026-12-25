import type { AREA_UNIT, COMMON_STATUS, LAND_TYPE } from "../constants/app";
import type { commonAttributes } from "./commonInterface";

export interface IFarmAttributes extends commonAttributes {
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
