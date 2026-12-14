import Joi from "joi";
import { PAYMENT_DIRECTION, PAYMENT_MODE, PAYMENT_TARGET_TYPE } from "../constants/app";
import { enumFieldAlternatives, uuidValidator } from "../helpers/joiCommonValidator";
import type { IPaymentAttributes } from "../interfaces";
import type { TPaymentCreatePayload } from "../types";
import { BaseCrudValidator } from "./commandValidator";

const paymentBaseSchema = Joi.object<IPaymentAttributes & TPaymentCreatePayload & { id?: string; startDate?: Date | string; endDate?: Date | string }>({
    id: uuidValidator(),
    userId: uuidValidator(),
    farmYearId: uuidValidator().allow("", null),
    direction: enumFieldAlternatives(PAYMENT_DIRECTION),
    targetType: enumFieldAlternatives(PAYMENT_TARGET_TYPE),
    targetId: uuidValidator(),
    partnerContactId: uuidValidator().allow("", null),
    counterpartyContactId: uuidValidator().allow("", null),
    amount: Joi.number().positive().precision(2).optional(),
    paymentDate: Joi.date().iso().optional(),
    paymentMode: enumFieldAlternatives(PAYMENT_MODE),
    referenceNo: Joi.string().trim().max(120).allow("", null).optional(),
    notes: Joi.string().trim().max(1000).allow("", null).optional(),
    startDate: Joi.date().iso().optional(),
    endDate: Joi.date().iso().optional(),
});

class PaymentValidator extends BaseCrudValidator<IPaymentAttributes & TPaymentCreatePayload & { id?: string; startDate?: Date | string; endDate?: Date | string }> {
    constructor() {
        super(paymentBaseSchema, {
            create: {
                required: ["targetType", "targetId", "amount", "paymentDate"],
                forbidden: ["id", "counterpartyContactId", "farmYearId", "startDate", "endDate"],
                customFields: {
                    paymentMode: enumFieldAlternatives(PAYMENT_MODE).default(PAYMENT_MODE.CASH),
                },
            },
            update: {
                forbidden: ["userId", "targetType", "targetId", "direction", "counterpartyContactId", "farmYearId", "startDate", "endDate"],
            },
            getAll: {
                singleOrArray: ["id", "userId", "farmYearId", "direction", "targetType", "targetId", "partnerContactId", "counterpartyContactId", "paymentMode"],
            },
            getAllWithPagination: {
                singleOrArray: ["id", "userId", "farmYearId", "direction", "targetType", "targetId", "partnerContactId", "counterpartyContactId", "paymentMode"],
            },
        });
    }
}

export const paymentValidator = new PaymentValidator();
