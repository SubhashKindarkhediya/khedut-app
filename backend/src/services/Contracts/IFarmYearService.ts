import type { IFarmYearAttributes } from "../../interfaces";
import type { FarmYear } from "../../models/psql/farmYearModel";
import type { TFilterReqData } from "../../types";
import type { ISequelizeCommonService, ISequelizeFilterResult } from "./ISequelizeCommonService";

export interface IFarmYearService extends ISequelizeCommonService<FarmYear> {
    getFilter(reqData: TFilterReqData<IFarmYearAttributes>): ISequelizeFilterResult<FarmYear, IFarmYearAttributes>;
}
