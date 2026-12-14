import type { FARM_YEAR_STATUS } from "../constants/app";
import type { commonAttributes } from "./commonInterface";

export interface IFarmYearAttributes extends commonAttributes {
    id: string;
    userId: string;
    label: string;
    startDate: string;
    endDate?: string | null;
    isCurrent: boolean;
    status: FARM_YEAR_STATUS;
}
