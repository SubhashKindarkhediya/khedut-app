import type { FilterQuery } from "mongoose";
import type { IUserFarmMetaAttributes } from "../../interfaces";
import type {
    TUserFarmMetaCarryForwardPayload,
    TUserFarmMetaContextQuery,
    TUserFarmMetaCreatePayload,
    TUserFarmMetaFilterReqData,
    TUserFarmMetaStatusUpdatePayload,
    TUserFarmMetaTransferPayload,
    TUserFarmMetaUpdatePayload,
} from "../../types";
import type { IMongooseCommonService, IMongooseFindOptions } from "./IMongooseCommonService";

export interface IUserFarmMetaContextResult {
    fromCache: boolean;
    records: IUserFarmMetaAttributes[];
}

export interface IUserFarmMetaTransferResult {
    transferredCount: number;
    skippedCount: number;
    createdRecords: IUserFarmMetaAttributes[];
}

export interface IUserFarmMetaCarryForwardResult {
    updatedFarmsCount: number;
    closedFarmsCount: number;
    copiedMembersCount: number;
}

export interface IUserFarmMetaService extends IMongooseCommonService<IUserFarmMetaAttributes> {
    getFilter(reqData: TUserFarmMetaFilterReqData): {
        filter: FilterQuery<IUserFarmMetaAttributes>;
        options: IMongooseFindOptions<IUserFarmMetaAttributes>;
    };
    createMeta(payload: TUserFarmMetaCreatePayload, actorUserId: string, isAdmin: boolean): Promise<IUserFarmMetaAttributes>;
    getByUserAndFarm(query: TUserFarmMetaContextQuery, requesterUserId: string, isAdmin: boolean): Promise<IUserFarmMetaContextResult>;
    getMetaById(id: string, requesterUserId: string, isAdmin: boolean): Promise<IUserFarmMetaAttributes>;
    updateMeta(id: string, updateData: TUserFarmMetaUpdatePayload, requesterUserId: string, isAdmin: boolean): Promise<IUserFarmMetaAttributes | null>;
    updateMetaStatus(payload: TUserFarmMetaStatusUpdatePayload, requesterUserId: string, isAdmin: boolean): Promise<IUserFarmMetaAttributes | null>;
    transferMetaToFarmYear(payload: TUserFarmMetaTransferPayload, ownerUserId: string, actorUserId: string, isAdmin: boolean): Promise<IUserFarmMetaTransferResult>;
    carryForwardYear(payload: TUserFarmMetaCarryForwardPayload, ownerUserId: string, actorUserId: string, isAdmin: boolean): Promise<IUserFarmMetaCarryForwardResult>;
    softDeleteMeta(id: string, requesterUserId: string, isAdmin: boolean): Promise<{ deletedCount: number }>;
}
