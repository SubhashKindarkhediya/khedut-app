import type { FARM_YEAR_STATUS } from "../constants/app";
import type { ICommonTimestamps } from "./commonType";

export interface IFarmYear extends ICommonTimestamps {
    id: string;
    userId: string;
    label: string;
    startDate: string;
    endDate?: string | null;
    isCurrent: boolean;
    status: FARM_YEAR_STATUS;
}

export interface ICreateFarmYearPayload {
    label: string;
    startDate: string;
    endDate?: string | null;
    isCurrent?: boolean;
}
