import Joi from "joi";
import { CONTACT_TYPE, EQUIPMENT_EXPENSE_CATEGORY, ITEM_UNIT, PAYMENT_MODE, PAYMENT_STATUS } from "../constants/app";
import { enumFieldAlternatives, mobileValidator, uuidValidator } from "../helpers/joiCommonValidator";
import type { TEquipmentExpenseCreatePayload } from "../types";
import { BaseCrudValidator } from "./commandValidator";

const equipmentExpenseBaseSchema = Joi.object<
    TEquipmentExpenseCreatePayload & {
        id?: string;
        paymentStatus?: PAYMENT_STATUS;
        startDate?: Date | string;
        endDate?: Date | string;
        includeDetails?: boolean;
    }
>({
    id: uuidValidator(),
    userId: uuidValidator(),
    farmYearId: uuidValidator().allow("", null),
    equipmentId: uuidValidator(),
    contactId: uuidValidator().allow("", null),
    contactName: Joi.string().trim().min(1).max(120).optional(),
    contactPhone: mobileValidator().allow("", null),
    contactCountryCode: Joi.string().trim().min(1).max(5).optional(),
    contactType: enumFieldAlternatives(CONTACT_TYPE),
    contactVillage: Joi.string().trim().max(120).allow("", null).optional(),
    category: enumFieldAlternatives(EQUIPMENT_EXPENSE_CATEGORY),
    expenseDate: Joi.date().iso().optional(),
    title: Joi.string().trim().min(1).max(160).optional(),
    qty: Joi.number().positive().precision(3).allow(null).optional(),
    unit: enumFieldAlternatives(ITEM_UNIT).allow(null),
    rate: Joi.number().min(0).precision(2).allow(null).optional(),
    totalAmount: Joi.number().positive().precision(2).optional(),
    paidAmount: Joi.number().min(0).precision(2).optional(),
    paidByContactId: uuidValidator().allow("", null),
    paymentMode: enumFieldAlternatives(PAYMENT_MODE),
    paymentStatus: enumFieldAlternatives(PAYMENT_STATUS),
    attachmentUrls: Joi.array().items(Joi.string().trim().max(500)).max(10).allow(null).optional(),
    notes: Joi.string().trim().max(1000).allow("", null).optional(),
    startDate: Joi.date().iso().optional(),
    endDate: Joi.date().iso().optional(),
    includeDetails: Joi.boolean().optional(),
});

class EquipmentExpenseValidator extends BaseCrudValidator<
    TEquipmentExpenseCreatePayload & {
        id?: string;
        paymentStatus?: PAYMENT_STATUS;
        startDate?: Date | string;
        endDate?: Date | string;
        includeDetails?: boolean;
    }
> {
    constructor() {
        super(equipmentExpenseBaseSchema, {
            create: {
                required: ["equipmentId", "category", "expenseDate", "title"],
                forbidden: ["id", "paymentStatus", "startDate", "endDate", "includeDetails"],
                customFields: {
                    category: enumFieldAlternatives(EQUIPMENT_EXPENSE_CATEGORY, true),
                    paidAmount: Joi.number().min(0).precision(2).default(0),
                    paymentMode: enumFieldAlternatives(PAYMENT_MODE).default(PAYMENT_MODE.CASH),
                },
            },
            update: {
                forbidden: ["userId", "paidAmount", "paidByContactId", "paymentMode", "paymentStatus", "startDate", "endDate", "includeDetails"],
            },
            getById: {
                customFields: {
                    includeDetails: Joi.boolean().optional(),
                },
            },
            getAll: {
                singleOrArray: ["id", "userId", "farmYearId", "equipmentId", "contactId", "category", "paymentStatus"],
                forbidden: ["paidAmount", "paidByContactId"],
            },
            getAllWithPagination: {
                singleOrArray: ["id", "userId", "farmYearId", "equipmentId", "contactId", "category", "paymentStatus"],
                forbidden: ["paidAmount", "paidByContactId"],
            },
        });
    }
}

export const equipmentExpenseValidator = new EquipmentExpenseValidator();
