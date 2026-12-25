import Joi from "joi";
import { CONTACT_TYPE, EXPENSE_ALLOCATION_SCOPE, EXPENSE_SPLIT_MODE, PAYMENT_MODE, PAYMENT_STATUS, WAGE_TYPE } from "../constants/app";
import { enumFieldAlternatives, mobileValidator, uuidAlternatives, uuidValidator } from "../helpers/joiCommonValidator";
import type { TLabourCreatePayload } from "../types";
import { BaseCrudValidator } from "./commandValidator";

const allocationInputItemSchema = Joi.object({
    cropId: uuidValidator(true),
    allocatedAmount: Joi.number().positive().precision(2).optional(),
});

const partnerShareOverrideItemSchema = Joi.object({
    contactId: uuidValidator(true),
    sharePct: Joi.number().min(0).max(100).precision(2).required(),
});

const labourBaseSchema = Joi.object<
    TLabourCreatePayload & {
        id?: string;
        cropId?: string | string[];
        paymentStatus?: PAYMENT_STATUS;
        startDate?: Date | string;
        endDate?: Date | string;
        includeDetails?: boolean;
    }
>({
    id: uuidValidator(),
    userId: uuidValidator(),
    farmYearId: uuidValidator().allow("", null),
    farmId: uuidValidator().allow("", null),
    cropId: uuidAlternatives(false, true),
    workDate: Joi.date().iso().optional(),
    workTitle: Joi.string().trim().min(1).max(160).optional(),
    wageType: enumFieldAlternatives(WAGE_TYPE),
    workerCount: Joi.number().integer().min(0).max(5000).optional(),
    days: Joi.number().min(0).precision(2).allow(null).optional(),
    halfDayWorkerCount: Joi.number().integer().min(0).max(5000).optional(),
    halfDayCount: Joi.number().min(0).precision(2).allow(null).optional(),
    rate: Joi.number().min(0).precision(2).allow(null).optional(),
    totalAmount: Joi.number().positive().precision(2).optional(),
    allocationScope: enumFieldAlternatives(EXPENSE_ALLOCATION_SCOPE),
    splitMode: enumFieldAlternatives(EXPENSE_SPLIT_MODE),
    cropIds: Joi.array().items(uuidValidator(true)).min(1).optional(),
    allocations: Joi.array().items(allocationInputItemSchema).min(1).optional(),
    contactId: uuidValidator().allow("", null),
    contactName: Joi.string().trim().min(1).max(120).optional(),
    contactPhone: mobileValidator().allow("", null),
    contactCountryCode: Joi.string().trim().min(1).max(5).optional(),
    contactType: enumFieldAlternatives(CONTACT_TYPE),
    contactVillage: Joi.string().trim().max(120).allow("", null).optional(),
    paidAmount: Joi.number().min(0).precision(2).optional(),
    paidByContactId: uuidValidator().allow("", null),
    paymentMode: enumFieldAlternatives(PAYMENT_MODE),
    paymentReferenceNo: Joi.string().trim().max(120).allow("", null).optional(),
    paymentStatus: enumFieldAlternatives(PAYMENT_STATUS),
    partnerShareOverrides: Joi.array().items(partnerShareOverrideItemSchema).min(1).allow(null).optional(),
    notes: Joi.string().trim().max(1000).allow("", null).optional(),
    startDate: Joi.date().iso().optional(),
    endDate: Joi.date().iso().optional(),
    includeDetails: Joi.boolean().optional(),
});

class LabourValidator extends BaseCrudValidator<
    TLabourCreatePayload & {
        id?: string;
        cropId?: string | string[];
        paymentStatus?: PAYMENT_STATUS;
        startDate?: Date | string;
        endDate?: Date | string;
        includeDetails?: boolean;
    }
> {
    constructor() {
        super(labourBaseSchema, {
            create: {
                required: ["workDate", "workTitle"],
                forbidden: ["id", "cropId", "paymentStatus", "startDate", "endDate", "includeDetails"],
                customFields: {
                    wageType: enumFieldAlternatives(WAGE_TYPE).default(WAGE_TYPE.DAILY),
                    workerCount: Joi.number().integer().min(0).max(5000).default(1),
                    halfDayWorkerCount: Joi.number().integer().min(0).max(5000).default(0),
                    paidAmount: Joi.number().min(0).precision(2).default(0),
                    paymentMode: enumFieldAlternatives(PAYMENT_MODE).default(PAYMENT_MODE.CASH),
                },
            },
            update: {
                forbidden: ["userId", "cropId", "paidAmount", "paidByContactId", "paymentMode", "paymentReferenceNo", "paymentStatus", "startDate", "endDate", "includeDetails"],
            },
            getById: {
                customFields: {
                    includeDetails: Joi.boolean().optional(),
                },
            },
            getAll: {
                singleOrArray: ["id", "userId", "farmYearId", "farmId", "wageType", "allocationScope", "splitMode", "contactId", "paymentStatus", "cropId"],
                forbidden: ["cropIds", "allocations", "paidAmount", "paidByContactId", "paymentReferenceNo"],
            },
            getAllWithPagination: {
                singleOrArray: ["id", "userId", "farmYearId", "farmId", "wageType", "allocationScope", "splitMode", "contactId", "paymentStatus", "cropId"],
                forbidden: ["cropIds", "allocations", "paidAmount", "paidByContactId", "paymentReferenceNo"],
            },
        });
    }
}

export const labourValidator = new LabourValidator();
