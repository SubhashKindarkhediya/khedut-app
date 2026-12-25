import Joi from "joi";
import { CONTACT_TYPE, ENTRY_SOURCE, EXPENSE_ALLOCATION_SCOPE, EXPENSE_SPLIT_MODE, INCOME_CATEGORY, INCOME_KIND, ITEM_UNIT, PAYMENT_MODE, PAYMENT_STATUS } from "../constants/app";
import { enumFieldAlternatives, mobileValidator, uuidAlternatives, uuidValidator } from "../helpers/joiCommonValidator";
import type { TIncomeCreatePayload } from "../types";
import { BaseCrudValidator } from "./commandValidator";

const allocationInputItemSchema = Joi.object({
    cropId: uuidValidator(true),
    allocatedAmount: Joi.number().positive().precision(2).optional(),
});

const partnerShareOverrideItemSchema = Joi.object({
    contactId: uuidValidator(true),
    sharePct: Joi.number().min(0).max(100).precision(2).required(),
});

const incomeBaseSchema = Joi.object<
    TIncomeCreatePayload & {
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
    incomeDate: Joi.date().iso().optional(),
    kind: enumFieldAlternatives(INCOME_KIND),
    category: enumFieldAlternatives(INCOME_CATEGORY),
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
    title: Joi.string().trim().min(1).max(160).optional(),
    qty: Joi.number().positive().precision(3).allow(null).optional(),
    unit: enumFieldAlternatives(ITEM_UNIT).allow(null),
    rate: Joi.number().min(0).precision(2).allow(null).optional(),
    totalAmount: Joi.number().positive().precision(2).optional(),
    receivedAmount: Joi.number().min(0).precision(2).optional(),
    receivedByContactId: uuidValidator().allow("", null),
    paymentMode: enumFieldAlternatives(PAYMENT_MODE),
    paymentReferenceNo: Joi.string().trim().max(120).allow("", null).optional(),
    paymentStatus: enumFieldAlternatives(PAYMENT_STATUS),
    source: enumFieldAlternatives(ENTRY_SOURCE),
    partnerShareOverrides: Joi.array().items(partnerShareOverrideItemSchema).min(1).allow(null).optional(),
    attachmentUrl: Joi.string().trim().max(500).allow("", null).optional(),
    attachmentUrls: Joi.array().items(Joi.string().trim().max(500)).max(10).allow(null).optional(),
    notes: Joi.string().trim().max(1000).allow("", null).optional(),
    startDate: Joi.date().iso().optional(),
    endDate: Joi.date().iso().optional(),
    includeDetails: Joi.boolean().optional(),
});

class IncomeValidator extends BaseCrudValidator<
    TIncomeCreatePayload & {
        id?: string;
        cropId?: string | string[];
        paymentStatus?: PAYMENT_STATUS;
        startDate?: Date | string;
        endDate?: Date | string;
        includeDetails?: boolean;
    }
> {
    constructor() {
        super(incomeBaseSchema, {
            create: {
                required: ["incomeDate", "title"],
                forbidden: ["id", "cropId", "paymentStatus", "startDate", "endDate", "includeDetails"],
                customFields: {
                    kind: enumFieldAlternatives(INCOME_KIND).default(INCOME_KIND.CROP_SALE),
                    category: enumFieldAlternatives(INCOME_CATEGORY).default(INCOME_CATEGORY.CROP_SALE),
                    receivedAmount: Joi.number().min(0).precision(2).default(0),
                    paymentMode: enumFieldAlternatives(PAYMENT_MODE).default(PAYMENT_MODE.CASH),
                    source: enumFieldAlternatives(ENTRY_SOURCE).default(ENTRY_SOURCE.MANUAL),
                },
            },
            update: {
                forbidden: ["userId", "cropId", "receivedAmount", "receivedByContactId", "paymentMode", "paymentReferenceNo", "paymentStatus", "startDate", "endDate", "includeDetails"],
            },
            getById: {
                customFields: {
                    includeDetails: Joi.boolean().optional(),
                },
            },
            getAll: {
                singleOrArray: ["id", "userId", "farmYearId", "farmId", "kind", "category", "allocationScope", "splitMode", "contactId", "paymentStatus", "source", "cropId"],
                forbidden: ["cropIds", "allocations", "receivedAmount", "receivedByContactId", "paymentReferenceNo"],
            },
            getAllWithPagination: {
                singleOrArray: ["id", "userId", "farmYearId", "farmId", "kind", "category", "allocationScope", "splitMode", "contactId", "paymentStatus", "source", "cropId"],
                forbidden: ["cropIds", "allocations", "receivedAmount", "receivedByContactId", "paymentReferenceNo"],
            },
        });
    }
}

export const incomeValidator = new IncomeValidator();
