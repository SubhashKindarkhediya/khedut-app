import type { IFarmAttributes } from "../../interfaces";
import type { Farm } from "../../models/psql/farmModel";
import type { TFilterReqData } from "../../types";
import type { ISequelizeCommonService, ISequelizeFilterResult } from "./ISequelizeCommonService";

export interface IFarmService extends ISequelizeCommonService<Farm> {
    getFilter(reqData: TFilterReqData<IFarmAttributes>): ISequelizeFilterResult<Farm, IFarmAttributes>;
}
