import type { AUDIT_ACTION, AUDIT_ENTITY_TYPE } from "../constants/app";
import type { commonAttributes } from "./commonInterface";

export interface IAuditLogAttributes extends commonAttributes {
    id: string;
    ownerUserId: string;
    actorUserId: string;
    entityType: AUDIT_ENTITY_TYPE;
    entityId: string;
    action: AUDIT_ACTION;
    farmId?: string | null;
    farmYearId?: string | null;
    summary?: string | null;
    beforeData?: Record<string, unknown> | null;
    afterData?: Record<string, unknown> | null;
    changedFields: string[];
    ipAddress?: string | null;
    userAgent?: string | null;
}
