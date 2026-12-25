import type { COMMON_STATUS, LEASE_INSTALLMENT_STATUS, META_APPROVAL_STATUS, META_MEMBER_TYPE, META_RECORD_TYPE } from "../constants/app";
import type { commonAttributes } from "./commonInterface";

export interface IUserFarmMetaDocumentItem {
    title: string;
    documentType?: string | null;
    fileUrl: string;
    uploadedAt?: Date | null;
    notes?: string | null;
}

export interface ILeaseInstallmentItem {
    installmentNo: number;
    dueDate?: string | null;
    amount: number;
    paidAmount?: number;
    status: LEASE_INSTALLMENT_STATUS;
    notes?: string | null;
}

export interface ILeaseDetailsSubDoc {
    yearlyRent: number;
    startDate?: string | null;
    endDate?: string | null;
    installmentsCount?: number;
    installments?: ILeaseInstallmentItem[];
    notes?: string | null;
}

export interface IUserFarmMetaAttributes extends commonAttributes {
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
    joiningDate?: Date | null;
    endDate?: Date | null;
    rejectedDate?: Date | null;
    transferredFromMetaId?: string | null;
    leaseDetails?: ILeaseDetailsSubDoc | null;
    documents: IUserFarmMetaDocumentItem[];
    additionalField: Record<string, unknown>;
}
