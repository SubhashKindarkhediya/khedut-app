import Joi from "joi";
import { CONTACT_TYPE, ENTRY_SOURCE, EXPENSE_ALLOCATION_SCOPE, EXPENSE_CATEGORY, EXPENSE_KIND, EXPENSE_SPLIT_MODE, ITEM_UNIT, PAYMENT_MODE, PAYMENT_STATUS } from "../constants/app";
import { enumFieldAlternatives, mobileValidator, uuidAlternatives, uuidValidator } from "../helpers/joiCommonValidator";
import type { TExpenseCreatePayload } from "../types";
import { BaseCrudValidator } from "./commandValidator";

const allocationInputItemSchema = Joi.object({
    cropId: uuidValidator(true),
    allocatedAmount: Joi.number().positive().precision(2).optional(),
});

const partnerShareOverrideItemSchema = Joi.object({
    contactId: uuidValidator(true),
    sharePct: Joi.number().min(0).max(100).precision(2).required(),
});

const expenseBaseSchema = Joi.object<
    TExpenseCreatePayload & {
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
    expenseDate: Joi.date().iso().optional(),
    kind: enumFieldAlternatives(EXPENSE_KIND),
    category: enumFieldAlternatives(EXPENSE_CATEGORY),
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
    itemName: Joi.string().trim().min(1).max(160).optional(),
    qty: Joi.number().positive().precision(3).allow(null).optional(),
    unit: enumFieldAlternatives(ITEM_UNIT).allow(null),
    rate: Joi.number().min(0).precision(2).allow(null).optional(),
    totalAmount: Joi.number().positive().precision(2).optional(),
    paidAmount: Joi.number().min(0).precision(2).optional(),
    paidByContactId: uuidValidator().allow("", null),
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

class ExpenseValidator extends BaseCrudValidator<
    TExpenseCreatePayload & {
        id?: string;
        cropId?: string | string[];
        paymentStatus?: PAYMENT_STATUS;
        startDate?: Date | string;
        endDate?: Date | string;
        includeDetails?: boolean;
    }
> {
    constructor() {
        super(expenseBaseSchema, {
            create: {
                required: ["expenseDate", "kind", "category", "itemName"],
                forbidden: ["id", "cropId", "paymentStatus", "startDate", "endDate", "includeDetails"],
                customFields: {
                    paidAmount: Joi.number().min(0).precision(2).default(0),
                    paymentMode: enumFieldAlternatives(PAYMENT_MODE).default(PAYMENT_MODE.CASH),
                    source: enumFieldAlternatives(ENTRY_SOURCE).default(ENTRY_SOURCE.MANUAL),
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
                singleOrArray: ["id", "userId", "farmYearId", "farmId", "kind", "category", "allocationScope", "splitMode", "contactId", "paymentStatus", "source", "cropId"],
                forbidden: ["cropIds", "allocations", "paidAmount", "paidByContactId", "paymentReferenceNo"],
            },
            getAllWithPagination: {
                singleOrArray: ["id", "userId", "farmYearId", "farmId", "kind", "category", "allocationScope", "splitMode", "contactId", "paymentStatus", "source", "cropId"],
                forbidden: ["cropIds", "allocations", "paidAmount", "paidByContactId", "paymentReferenceNo"],
            },
        });
    }
}

export const expenseValidator = new ExpenseValidator();
