import Joi from "joi";
import { CONTACT_TYPE, PAYMENT_MODE, PAYMENT_STATUS, RENTAL_BILLING_UNIT, RENTAL_DRIVER_FEE_TYPE } from "../constants/app";
import { enumFieldAlternatives, mobileValidator, uuidValidator } from "../helpers/joiCommonValidator";
import type { TEquipmentRentalCreatePayload } from "../types";
import { BaseCrudValidator } from "./commandValidator";

const partnerShareOverrideItemSchema = Joi.object({
    contactId: uuidValidator(true),
    sharePct: Joi.number().min(0).max(100).precision(2).required(),
});

const equipmentRentalBaseSchema = Joi.object<
    TEquipmentRentalCreatePayload & {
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
    attachedEquipmentId: uuidValidator().allow("", null),
    partyContactId: uuidValidator().allow("", null),
    partyContactName: Joi.string().trim().min(1).max(120).optional(),
    partyContactPhone: mobileValidator().allow("", null),
    partyContactCountryCode: Joi.string().trim().min(1).max(5).optional(),
    partyContactType: enumFieldAlternatives(CONTACT_TYPE),
    partyContactVillage: Joi.string().trim().max(120).allow("", null).optional(),
    driverContactId: uuidValidator().allow("", null),
    rentalDate: Joi.date().iso().optional(),
    workTitle: Joi.string().trim().min(1).max(160).optional(),
    village: Joi.string().trim().max(120).allow("", null).optional(),
    billingUnit: enumFieldAlternatives(RENTAL_BILLING_UNIT),
    durationMinutes: Joi.number().integer().min(1).max(14400).allow(null).optional(),
    qty: Joi.number().positive().precision(3).allow(null).optional(),
    rate: Joi.number().min(0).precision(2).allow(null).optional(),
    totalAmount: Joi.number().positive().precision(2).optional(),
    receivedAmount: Joi.number().min(0).precision(2).optional(),
    receivedByContactId: uuidValidator().allow("", null),
    paymentMode: enumFieldAlternatives(PAYMENT_MODE),
    paymentStatus: enumFieldAlternatives(PAYMENT_STATUS),
    driverFeeType: enumFieldAlternatives(RENTAL_DRIVER_FEE_TYPE),
    driverFeeRate: Joi.number().min(0).precision(2).allow(null).optional(),
    driverFeeAmount: Joi.number().min(0).precision(2).allow(null).optional(),
    partnerShareOverrides: Joi.array().items(partnerShareOverrideItemSchema).min(1).allow(null).optional(),
    notes: Joi.string().trim().max(1000).allow("", null).optional(),
    startDate: Joi.date().iso().optional(),
    endDate: Joi.date().iso().optional(),
    includeDetails: Joi.boolean().optional(),
});

class EquipmentRentalValidator extends BaseCrudValidator<
    TEquipmentRentalCreatePayload & {
        id?: string;
        paymentStatus?: PAYMENT_STATUS;
        startDate?: Date | string;
        endDate?: Date | string;
        includeDetails?: boolean;
    }
> {
    constructor() {
        super(equipmentRentalBaseSchema, {
            create: {
                required: ["equipmentId", "rentalDate", "workTitle", "billingUnit"],
                forbidden: ["id", "paymentStatus", "startDate", "endDate", "includeDetails"],
                customFields: {
                    billingUnit: enumFieldAlternatives(RENTAL_BILLING_UNIT, true),
                    receivedAmount: Joi.number().min(0).precision(2).default(0),
                    paymentMode: enumFieldAlternatives(PAYMENT_MODE).default(PAYMENT_MODE.CASH),
                    driverFeeType: enumFieldAlternatives(RENTAL_DRIVER_FEE_TYPE).default(RENTAL_DRIVER_FEE_TYPE.NONE),
                },
            },
            update: {
                forbidden: ["userId", "receivedAmount", "receivedByContactId", "paymentMode", "paymentStatus", "startDate", "endDate", "includeDetails"],
            },
            getById: {
                customFields: {
                    includeDetails: Joi.boolean().optional(),
                },
            },
            getAll: {
                singleOrArray: ["id", "userId", "farmYearId", "equipmentId", "partyContactId", "driverContactId", "billingUnit", "paymentStatus"],
                forbidden: ["receivedAmount", "receivedByContactId"],
            },
            getAllWithPagination: {
                singleOrArray: ["id", "userId", "farmYearId", "equipmentId", "partyContactId", "driverContactId", "billingUnit", "paymentStatus"],
                forbidden: ["receivedAmount", "receivedByContactId"],
            },
        });
    }
}

export const equipmentRentalValidator = new EquipmentRentalValidator();
