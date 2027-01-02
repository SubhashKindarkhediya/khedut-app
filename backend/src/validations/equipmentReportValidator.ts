import Joi from "joi";
import { uuidValidator } from "../helpers/joiCommonValidator";
import { BaseValidator } from "../helpers/joiSchemaBuilder";
import type { TEquipmentReportFilterQuery } from "../types";

const baseFilterSchema = Joi.object<TEquipmentReportFilterQuery>({
    userId: uuidValidator(),
    farmYearId: uuidValidator().allow("", null),
    equipmentId: uuidValidator().allow("", null),
    partyContactId: uuidValidator().allow("", null),
    driverContactId: uuidValidator().allow("", null),
    startDate: Joi.date().iso().optional(),
    endDate: Joi.date().iso().optional(),
});

class EquipmentReportValidator {
    dashboardValidator = BaseValidator.middleware(baseFilterSchema);
    byEquipmentValidator = BaseValidator.middleware(baseFilterSchema);
    partyLedgerValidator = BaseValidator.middleware(baseFilterSchema);
    driverLedgerValidator = BaseValidator.middleware(baseFilterSchema);
}

export const equipmentReportValidator = new EquipmentReportValidator();
