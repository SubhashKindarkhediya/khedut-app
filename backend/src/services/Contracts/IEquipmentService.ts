import type { IEquipmentAttributes } from "../../interfaces";
import type { Equipment } from "../../models/psql/equipmentModel";
import type { TFilterReqData } from "../../types";
import type { ISequelizeCommonService, ISequelizeFilterResult } from "./ISequelizeCommonService";

export interface IEquipmentService extends ISequelizeCommonService<Equipment> {
    getFilter(reqData: TFilterReqData<IEquipmentAttributes>): ISequelizeFilterResult<Equipment, IEquipmentAttributes>;
}
