import Joi from "joi";
import { AUDIT_ACTION, AUDIT_ENTITY_TYPE } from "../constants/app";
import { enumFieldAlternatives, objectIdValidator, uuidValidator } from "../helpers/joiCommonValidator";
import type { TAuditLogFilterReqData } from "../types";
import { BaseCrudValidator } from "./commandValidator";

const auditLogBaseSchema = Joi.object<TAuditLogFilterReqData & { id?: string }>({
    id: objectIdValidator(),
    ownerUserId: uuidValidator(),
    actorUserId: uuidValidator(),
    entityType: enumFieldAlternatives(AUDIT_ENTITY_TYPE),
    entityId: Joi.string().trim().max(120).optional(),
    action: enumFieldAlternatives(AUDIT_ACTION),
    farmId: uuidValidator(),
    farmYearId: uuidValidator(),
    startDate: Joi.date().iso().optional(),
    endDate: Joi.date().iso().optional(),
});

class AuditLogValidator extends BaseCrudValidator<TAuditLogFilterReqData & { id?: string }> {
    constructor() {
        super(auditLogBaseSchema, {
            getAll: {
                singleOrArray: ["id", "ownerUserId", "actorUserId", "entityType", "entityId", "action", "farmId", "farmYearId"],
            },
            getAllWithPagination: {
                singleOrArray: ["id", "ownerUserId", "actorUserId", "entityType", "entityId", "action", "farmId", "farmYearId"],
            },
        });
    }
}

export const auditLogValidator = new AuditLogValidator();
