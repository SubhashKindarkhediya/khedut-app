import type { Includeable } from "sequelize";
import type { ICropAttributes } from "../../interfaces";
import type { Crop } from "../../models/psql/cropModel";
import type { TFilterReqData } from "../../types";
import type { ISequelizeCommonService, ISequelizeFilterResult } from "./ISequelizeCommonService";

export type TCropFilterReqData = TFilterReqData<ICropAttributes> & {
    includeDetails?: boolean;
};

export interface ICropService extends ISequelizeCommonService<Crop> {
    getFilter(reqData: TCropFilterReqData): ISequelizeFilterResult<Crop, ICropAttributes>;
    addDocsDetails(): Includeable[];
}
