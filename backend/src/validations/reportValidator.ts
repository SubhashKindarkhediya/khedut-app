import Joi from "joi";
import { SEASON_TYPE } from "../constants/app";
import { enumFieldAlternatives, uuidValidator } from "../helpers/joiCommonValidator";
import { BaseValidator } from "../helpers/joiSchemaBuilder";

const baseReportFilterSchema = Joi.object({
    userId: uuidValidator(),
    farmYearId: uuidValidator().allow("", null),
    seasonType: enumFieldAlternatives(SEASON_TYPE),
    farmId: uuidValidator().allow("", null),
    cropId: uuidValidator().allow("", null),
});

const pendingDuesSchema = Joi.object({
    userId: uuidValidator(),
    farmYearId: uuidValidator().allow("", null),
    farmId: uuidValidator().allow("", null),
    contactId: uuidValidator().allow("", null),
});

const partyLedgerSchema = Joi.object({
    userId: uuidValidator(),
    contactId: uuidValidator(true),
    farmYearId: uuidValidator().allow("", null),
});

export const reportValidator = {
    dashboardValidator: BaseValidator.middleware(baseReportFilterSchema),
    cropProfitLossValidator: BaseValidator.middleware(baseReportFilterSchema),
    expenseBreakdownValidator: BaseValidator.middleware(baseReportFilterSchema),
    pendingDuesValidator: BaseValidator.middleware(pendingDuesSchema),
    partyLedgerValidator: BaseValidator.middleware(partyLedgerSchema),
};
