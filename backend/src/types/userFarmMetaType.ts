import type { COMMON_STATUS, CONTACT_TYPE, META_APPROVAL_STATUS, META_MEMBER_TYPE, META_RECORD_TYPE } from "../constants/app";
import type { ILeaseDetailsSubDoc, IUserFarmMetaAttributes, IUserFarmMetaDocumentItem } from "../interfaces/userFarmMetaInterface";
import type { TFilterReqData } from "./commonType";

export type TUserFarmMetaCreatePayload = {
    ownerUserId?: string;
    farmId: string;
    farmYearId?: string | null;
    contactId?: string | null;
    memberUserId?: string | null;
    contactName?: string | null;
    contactPhone?: string | null;
    contactCountryCode?: string | null;
    contactType?: CONTACT_TYPE;
    contactVillage?: string | null;
    roleCode?: string | null;
    memberType?: META_MEMBER_TYPE;
    metaType?: META_RECORD_TYPE;
    isSelfMeta?: boolean;
    status?: META_APPROVAL_STATUS;
    isActive?: COMMON_STATUS;
    expenseSharePct?: number;
    incomeSharePct?: number;
    categoryExpenseShares?: Record<string, number>;
    allocatedAreaValue?: number | null;
    cropIds?: string[];
    autoSyncOwnerShare?: boolean;
    joiningDate?: Date | string | null;
    endDate?: Date | string | null;
    leaseDetails?: ILeaseDetailsSubDoc | null;
    documents?: IUserFarmMetaDocumentItem[];
    additionalField?: Record<string, unknown>;
};

export type TUserFarmMetaUpdatePayload = Partial<Omit<IUserFarmMetaAttributes, "id" | "ownerUserId" | "farmId" | "memberCode" | "createdBy" | "createdAt" | "updatedAt" | "deletedAt">> & {
    autoSyncOwnerShare?: boolean;
};

export type TUserFarmMetaStatusUpdatePayload = {
    id: string;
    status: META_APPROVAL_STATUS;
    isActive?: COMMON_STATUS;
    joiningDate?: Date | string | null;
    endDate?: Date | string | null;
    rejectedDate?: Date | string | null;
};

export type TUserFarmMetaTransferPayload = {
    sourceFarmId: string;
    sourceFarmYearId?: string | null;
    targetFarmId?: string;
    targetFarmYearId: string;
    metaIds?: string[];
    markOldLeft?: boolean;
    targetStatus?: META_APPROVAL_STATUS;
    resetLeaseInstallments?: boolean;
};

export type TUserFarmMetaContextQuery = {
    farmId: string;
    farmYearId?: string | null;
    contactId?: string | null;
    memberUserId?: string | null;
    memberType?: META_MEMBER_TYPE;
    metaType?: META_RECORD_TYPE;
};

export type TUserFarmMetaFilterReqData = TFilterReqData<IUserFarmMetaAttributes>;

export type TUserFarmMetaCarryForwardFarmItem = {
    farmId: string;
    keepOpen: boolean;
    copyMembers?: boolean;
};

export type TUserFarmMetaCarryForwardPayload = {
    sourceFarmYearId?: string | null;
    targetFarmYearId: string;
    farms: TUserFarmMetaCarryForwardFarmItem[];
};
