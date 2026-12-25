import type { COMMON_STATUS, CONTACT_TYPE, LEASE_INSTALLMENT_STATUS, META_APPROVAL_STATUS, META_MEMBER_TYPE, META_RECORD_TYPE } from "../constants/app";
import type { ICommonTimestamps } from "./commonType";

export interface ILeaseInstallmentItem {
    installmentNo: number;
    dueDate?: string | null;
    amount: number;
    paidAmount?: number;
    status: LEASE_INSTALLMENT_STATUS;
    notes?: string | null;
}

export interface ILeaseDetails {
    yearlyRent: number;
    startDate?: string | null;
    endDate?: string | null;
    installmentsCount?: number;
    installments?: ILeaseInstallmentItem[];
    notes?: string | null;
}

export interface IUserFarmMeta extends ICommonTimestamps {
    id: string;
    ownerUserId: string;
    farmId: string;
    farmYearId?: string | null;
    contactId?: string | null;
    memberUserId?: string | null;
    roleCode?: string | null;
    memberType: META_MEMBER_TYPE;
    metaType: META_RECORD_TYPE;
    isSelfMeta: boolean;
    memberCode?: string | null;
    status: META_APPROVAL_STATUS;
    isActive: COMMON_STATUS;
    expenseSharePct: number;
    incomeSharePct: number;
    categoryExpenseShares?: Record<string, number>;
    allocatedAreaValue?: number | null;
    cropIds?: string[];
    joiningDate?: string | null;
    endDate?: string | null;
    leaseDetails?: ILeaseDetails | null;
    additionalField?: Record<string, unknown>;
}

export interface ICreateUserFarmMetaPayload {
    farmId: string;
    farmYearId?: string | null;
    contactId?: string | null;
    contactName?: string;
    contactPhone?: string | null;
    contactCountryCode?: string;
    contactType?: CONTACT_TYPE;
    contactVillage?: string | null;
    memberType: META_MEMBER_TYPE;
    metaType: META_RECORD_TYPE;
    expenseSharePct?: number;
    incomeSharePct?: number;
    categoryExpenseShares?: Record<string, number>;
    allocatedAreaValue?: number | null;
    cropIds?: string[];
    autoSyncOwnerShare?: boolean;
    leaseDetails?: ILeaseDetails | null;
    status?: META_APPROVAL_STATUS;
}

export interface IUpdateUserFarmMetaPayload {
    contactId?: string | null;
    memberType?: META_MEMBER_TYPE;
    metaType?: META_RECORD_TYPE;
    expenseSharePct?: number;
    incomeSharePct?: number;
    categoryExpenseShares?: Record<string, number>;
    allocatedAreaValue?: number | null;
    cropIds?: string[];
    autoSyncOwnerShare?: boolean;
    leaseDetails?: ILeaseDetails | null;
}

export interface ICarryForwardFarmItem {
    farmId: string;
    keepOpen: boolean;
    copyMembers?: boolean;
}

export interface ICarryForwardYearPayload {
    sourceFarmYearId?: string | null;
    targetFarmYearId: string;
    farms: ICarryForwardFarmItem[];
}

export interface ICarryForwardYearResult {
    updatedFarmsCount: number;
    closedFarmsCount: number;
    copiedMembersCount: number;
}
