import type { Includeable } from "sequelize";
import type { ILabourEntryAttributes } from "../../interfaces";
import type { LabourEntry } from "../../models/psql/labourEntryModel";
import type { TFilterReqData, TLabourCreatePayload, TLabourUpdatePayload } from "../../types";
import type { ISequelizeCommonService, ISequelizeFilterResult } from "./ISequelizeCommonService";

export type TLabourFilterReqData = TFilterReqData<ILabourEntryAttributes> & {
    cropId?: string | string[];
    startDate?: Date | string;
    endDate?: Date | string;
    includeDetails?: boolean;
};

export interface ILabourService extends ISequelizeCommonService<LabourEntry> {
    getFilter(reqData: TLabourFilterReqData): ISequelizeFilterResult<LabourEntry, ILabourEntryAttributes>;
    addDocsDetails(cropIdsFilter?: string[]): Includeable[];
    createLabour(payload: TLabourCreatePayload, actorUserId: string, isAdmin: boolean): Promise<LabourEntry | null>;
    getLabourById(id: string, requesterUserId: string, isAdmin: boolean, includeDetails?: boolean): Promise<LabourEntry>;
    updateLabour(payload: TLabourUpdatePayload, actorUserId: string, isAdmin: boolean): Promise<LabourEntry | null>;
    deleteLabour(id: string, actorUserId: string, isAdmin: boolean): Promise<{ deletedCount: number }>;
}
