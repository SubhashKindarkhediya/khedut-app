import Joi from "joi";
import { COMMON_STATUS, CONTACT_TYPE, DRIVER_FEE_TYPE, EQUIPMENT_META_TYPE, RENTAL_BILLING_UNIT } from "../constants/app";
import { enumFieldAlternatives, mobileValidator, objectIdValidator, uuidValidator } from "../helpers/joiCommonValidator";
import { BaseValidator } from "../helpers/joiSchemaBuilder";
import type { TUserEquipmentMetaContextQuery, TUserEquipmentMetaCreatePayload } from "../types";
import { BaseCrudValidator } from "./commandValidator";

const userEquipmentMetaBaseSchema = Joi.object<TUserEquipmentMetaCreatePayload & { id?: string }>({
    id: objectIdValidator(),
    ownerUserId: uuidValidator(),
    equipmentId: uuidValidator(),
    farmYearId: uuidValidator().allow("", null),
    metaType: enumFieldAlternatives(EQUIPMENT_META_TYPE),
    contactId: uuidValidator().allow("", null),
    contactName: Joi.string().trim().min(1).max(120).optional(),
    contactPhone: mobileValidator().allow("", null),
    contactCountryCode: Joi.string().trim().min(1).max(5).optional(),
    contactType: enumFieldAlternatives(CONTACT_TYPE),
    contactVillage: Joi.string().trim().max(120).allow("", null).optional(),
    isPrimary: Joi.boolean().optional(),
    driverFeeType: enumFieldAlternatives(DRIVER_FEE_TYPE),
    driverFeeValue: Joi.number().min(0).precision(2).optional(),
    expenseSharePct: Joi.number().min(0).max(100).precision(2).optional(),
    incomeSharePct: Joi.number().min(0).max(100).precision(2).optional(),
    billingUnit: enumFieldAlternatives(RENTAL_BILLING_UNIT).allow(null),
    defaultRate: Joi.number().min(0).precision(2).allow(null).optional(),
    isActive: enumFieldAlternatives(COMMON_STATUS),
    joiningDate: Joi.date().iso().allow(null).optional(),
    endDate: Joi.date().iso().allow(null).optional(),
    notes: Joi.string().trim().max(1000).allow("", null).optional(),
});

const contextQuerySchema = Joi.object<TUserEquipmentMetaContextQuery>({
    equipmentId: uuidValidator(true),
    farmYearId: uuidValidator().allow("", null),
    metaType: enumFieldAlternatives(EQUIPMENT_META_TYPE),
    isActive: enumFieldAlternatives(COMMON_STATUS),
});

class UserEquipmentMetaValidator extends BaseCrudValidator<TUserEquipmentMetaCreatePayload & { id?: string }> {
    constructor() {
        super(userEquipmentMetaBaseSchema, {
            create: {
                required: ["equipmentId", "metaType"],
                forbidden: ["id"],
                customFields: {
                    metaType: enumFieldAlternatives(EQUIPMENT_META_TYPE, true),
                    driverFeeType: enumFieldAlternatives(DRIVER_FEE_TYPE).default(DRIVER_FEE_TYPE.NONE),
                    driverFeeValue: Joi.number().min(0).precision(2).default(0),
                    expenseSharePct: Joi.number().min(0).max(100).precision(2).default(0),
                    incomeSharePct: Joi.number().min(0).max(100).precision(2).default(0),
                    isPrimary: Joi.boolean().default(false),
                    isActive: enumFieldAlternatives(COMMON_STATUS).default(COMMON_STATUS.ACTIVE),
                },
            },
            update: {
                forbidden: ["ownerUserId", "equipmentId", "metaType", "contactName", "contactPhone", "contactCountryCode", "contactType", "contactVillage"],
            },
            getAll: {
                singleOrArray: ["id", "ownerUserId", "equipmentId", "farmYearId", "metaType", "contactId", "billingUnit", "isActive"],
            },
            getAllWithPagination: {
                singleOrArray: ["id", "ownerUserId", "equipmentId", "farmYearId", "metaType", "contactId", "billingUnit", "isActive"],
            },
        });
    }

    getContextValidator = BaseValidator.middleware(contextQuerySchema);
}

export const userEquipmentMetaValidator = new UserEquipmentMetaValidator();
