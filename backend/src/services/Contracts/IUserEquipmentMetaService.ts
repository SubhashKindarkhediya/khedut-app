import type { FilterQuery } from "mongoose";
import type { IUserEquipmentMetaAttributes } from "../../interfaces";
import type { TUserEquipmentMetaContextQuery, TUserEquipmentMetaCreatePayload, TUserEquipmentMetaFilterReqData, TUserEquipmentMetaUpdatePayload } from "../../types";
import type { IMongooseCommonService, IMongooseFindOptions } from "./IMongooseCommonService";

export interface IUserEquipmentMetaContextResult {
    fromCache: boolean;
    records: IUserEquipmentMetaAttributes[];
}

export interface IUserEquipmentMetaService extends IMongooseCommonService<IUserEquipmentMetaAttributes> {
    getFilter(reqData: TUserEquipmentMetaFilterReqData): {
        filter: FilterQuery<IUserEquipmentMetaAttributes>;
        options: IMongooseFindOptions<IUserEquipmentMetaAttributes>;
    };
    createMeta(payload: TUserEquipmentMetaCreatePayload, actorUserId: string, isAdmin: boolean): Promise<IUserEquipmentMetaAttributes>;
    getContext(query: TUserEquipmentMetaContextQuery, requesterUserId: string, isAdmin: boolean): Promise<IUserEquipmentMetaContextResult>;
    getMetaById(id: string, requesterUserId: string, isAdmin: boolean): Promise<IUserEquipmentMetaAttributes>;
    updateMeta(id: string, updateData: TUserEquipmentMetaUpdatePayload, requesterUserId: string, isAdmin: boolean): Promise<IUserEquipmentMetaAttributes | null>;
    softDeleteMeta(id: string, requesterUserId: string, isAdmin: boolean): Promise<{ deletedCount: number }>;
}
