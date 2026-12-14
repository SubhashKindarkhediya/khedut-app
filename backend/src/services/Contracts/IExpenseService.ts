import type { Includeable } from "sequelize";
import type { IExpenseAttributes } from "../../interfaces";
import type { Expense } from "../../models/psql/expenseModel";
import type { TExpenseCreatePayload, TExpenseUpdatePayload, TFilterReqData } from "../../types";
import type { ISequelizeCommonService, ISequelizeFilterResult } from "./ISequelizeCommonService";

export type TExpenseFilterReqData = TFilterReqData<IExpenseAttributes> & {
    cropId?: string | string[];
    startDate?: Date | string;
    endDate?: Date | string;
    includeDetails?: boolean;
};

export interface IExpenseService extends ISequelizeCommonService<Expense> {
    getFilter(reqData: TExpenseFilterReqData): ISequelizeFilterResult<Expense, IExpenseAttributes>;
    addDocsDetails(cropIdsFilter?: string[]): Includeable[];
    createExpense(payload: TExpenseCreatePayload, actorUserId: string, isAdmin: boolean): Promise<Expense | null>;
    getExpenseById(id: string, requesterUserId: string, isAdmin: boolean, includeDetails?: boolean): Promise<Expense>;
    updateExpense(payload: TExpenseUpdatePayload, actorUserId: string, isAdmin: boolean): Promise<Expense | null>;
    deleteExpense(id: string, actorUserId: string, isAdmin: boolean): Promise<{ deletedCount: number }>;
}
