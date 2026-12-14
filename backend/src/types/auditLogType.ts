import type { AUDIT_ACTION, AUDIT_ENTITY_TYPE } from "../constants/app";
import type { IAuditLogAttributes } from "../interfaces/auditLogInterface";
import type { TFilterReqData } from "./commonType";

export type TAuditLogRecordInput = {
    ownerUserId: string;
    actorUserId: string;
    entityType: AUDIT_ENTITY_TYPE;
    entityId: string;
    action: AUDIT_ACTION;
    farmId?: string | null;
    farmYearId?: string | null;
    summary?: string | null;
    beforeData?: unknown;
    afterData?: unknown;
    changedFields?: string[];
    ipAddress?: string | null;
    userAgent?: string | null;
};

export type TAuditLogFilterReqData = TFilterReqData<IAuditLogAttributes> & {
    startDate?: Date | string;
    endDate?: Date | string;
};
