import type { Includeable } from "sequelize";
import type { IIncomeAttributes } from "../../interfaces";
import type { Income } from "../../models/psql/incomeModel";
import type { TFilterReqData, TIncomeCreatePayload, TIncomeUpdatePayload } from "../../types";
import type { ISequelizeCommonService, ISequelizeFilterResult } from "./ISequelizeCommonService";

export type TIncomeFilterReqData = TFilterReqData<IIncomeAttributes> & {
    cropId?: string | string[];
    startDate?: Date | string;
    endDate?: Date | string;
    includeDetails?: boolean;
};

export interface IIncomeService extends ISequelizeCommonService<Income> {
    getFilter(reqData: TIncomeFilterReqData): ISequelizeFilterResult<Income, IIncomeAttributes>;
    addDocsDetails(cropIdsFilter?: string[]): Includeable[];
    createIncome(payload: TIncomeCreatePayload, actorUserId: string, isAdmin: boolean): Promise<Income | null>;
    getIncomeById(id: string, requesterUserId: string, isAdmin: boolean, includeDetails?: boolean): Promise<Income>;
    updateIncome(payload: TIncomeUpdatePayload, actorUserId: string, isAdmin: boolean): Promise<Income | null>;
    deleteIncome(id: string, actorUserId: string, isAdmin: boolean): Promise<{ deletedCount: number }>;
}
