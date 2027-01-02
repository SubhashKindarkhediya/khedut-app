import type { IEquipmentExpenseAttributes } from "../../interfaces";
import type { EquipmentExpense } from "../../models/psql/equipmentExpenseModel";
import type { TEquipmentExpenseCreatePayload, TEquipmentExpenseUpdatePayload, TFilterReqData } from "../../types";
import type { ISequelizeCommonService, ISequelizeFilterResult } from "./ISequelizeCommonService";

export type TEquipmentExpenseFilterReqData = TFilterReqData<IEquipmentExpenseAttributes> & {
    startDate?: Date | string;
    endDate?: Date | string;
    includeDetails?: boolean;
};

export interface IEquipmentExpenseService extends ISequelizeCommonService<EquipmentExpense> {
    getFilter(reqData: TEquipmentExpenseFilterReqData): ISequelizeFilterResult<EquipmentExpense, IEquipmentExpenseAttributes>;
    createExpense(payload: TEquipmentExpenseCreatePayload, actorUserId: string, isAdmin: boolean): Promise<EquipmentExpense>;
    getExpenseById(id: string, requesterUserId: string, isAdmin: boolean, includeDetails?: boolean): Promise<EquipmentExpense>;
    updateExpense(id: string, payload: TEquipmentExpenseUpdatePayload, actorUserId: string, isAdmin: boolean): Promise<EquipmentExpense | null>;
    deleteExpense(id: string, actorUserId: string, isAdmin: boolean): Promise<{ deletedCount: number }>;
}
