import type { ClientSession, FilterQuery } from "mongoose";
import type { IAuditLogAttributes } from "../../interfaces";
import type { TAuditLogFilterReqData, TAuditLogRecordInput } from "../../types";
import type { IMongooseCommonService, IMongooseFindOptions } from "./IMongooseCommonService";

export interface IAuditLogRecordOptions {
    strict?: boolean;
    session?: ClientSession;
}

export interface IAuditLogService extends IMongooseCommonService<IAuditLogAttributes> {
    getFilter(reqData: TAuditLogFilterReqData): {
        filter: FilterQuery<IAuditLogAttributes>;
        options: IMongooseFindOptions<IAuditLogAttributes>;
    };
    recordAudit(input: TAuditLogRecordInput, options?: IAuditLogRecordOptions): Promise<IAuditLogAttributes | null>;
    getAuditLogById(id: string, requesterUserId: string, isAdmin: boolean): Promise<IAuditLogAttributes>;
}
