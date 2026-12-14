import type { IUserAttributes } from "../../interfaces";
import type { User } from "../../models/psql/userModel";
import type { TFilterReqData } from "../../types";
import type { ISequelizeCommonService, ISequelizeFilterResult } from "./ISequelizeCommonService";

export interface IUserService extends ISequelizeCommonService<User> {
    getFilter(reqData: TFilterReqData<IUserAttributes>): ISequelizeFilterResult<User, IUserAttributes>;
}
