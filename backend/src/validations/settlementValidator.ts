import Joi from "joi";
import { PAYMENT_MODE } from "../constants/app";
import { enumFieldAlternatives, uuidValidator } from "../helpers/joiCommonValidator";
import { BaseValidator } from "../helpers/joiSchemaBuilder";
import type { IPartnerSettlementAttributes } from "../interfaces";
import type { TSettlementCalculateQuery, TSyncLeaseRentPayload } from "../types";
import { BaseCrudValidator } from "./commandValidator";

const settlementBaseSchema = Joi.object<IPartnerSettlementAttributes & { id?: string; startDate?: Date | string; endDate?: Date | string }>({
    id: uuidValidator(),
    userId: uuidValidator(),
    farmYearId: uuidValidator(),
    farmId: uuidValidator(),
    cropId: uuidValidator().allow("", null),
    fromContactId: uuidValidator(),
    toContactId: uuidValidator(),
    amount: Joi.number().positive().precision(2).optional(),
    settledOn: Joi.date().iso().optional(),
    paymentMode: enumFieldAlternatives(PAYMENT_MODE),
    referenceNo: Joi.string().trim().max(120).allow("", null).optional(),
    notes: Joi.string().trim().max(1000).allow("", null).optional(),
    startDate: Joi.date().iso().optional(),
    endDate: Joi.date().iso().optional(),
});

const calculateQuerySchema = Joi.object<TSettlementCalculateQuery>({
    farmId: uuidValidator(true),
    farmYearId: uuidValidator(true),
    cropId: uuidValidator().allow("", null),
});

const syncLeaseRentSchema = Joi.object<TSyncLeaseRentPayload>({
    farmId: uuidValidator(true),
    farmYearId: uuidValidator(true),
    expenseDate: Joi.date().iso().optional(),
    cropIds: Joi.array().items(uuidValidator(true)).min(1).optional(),
});

class SettlementValidator extends BaseCrudValidator<IPartnerSettlementAttributes & { id?: string; startDate?: Date | string; endDate?: Date | string }> {
    constructor() {
        super(settlementBaseSchema, {
            create: {
                required: ["farmYearId", "farmId", "fromContactId", "toContactId", "amount", "settledOn"],
                forbidden: ["id", "startDate", "endDate"],
                customFields: {
                    paymentMode: enumFieldAlternatives(PAYMENT_MODE).default(PAYMENT_MODE.CASH),
                },
            },
            update: {
                forbidden: ["userId", "farmYearId", "farmId", "cropId", "startDate", "endDate"],
            },
            getAll: {
                singleOrArray: ["id", "userId", "farmYearId", "farmId", "cropId", "fromContactId", "toContactId", "paymentMode"],
            },
            getAllWithPagination: {
                singleOrArray: ["id", "userId", "farmYearId", "farmId", "cropId", "fromContactId", "toContactId", "paymentMode"],
            },
        });
    }

    calculateValidator = BaseValidator.middleware(calculateQuerySchema);
    syncLeaseRentValidator = BaseValidator.middleware(syncLeaseRentSchema);
}

export const settlementValidator = new SettlementValidator();
