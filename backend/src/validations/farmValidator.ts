import Joi from "joi";
import { AREA_UNIT, COMMON_STATUS, LAND_TYPE } from "../constants/app";
import { enumFieldAlternatives, pinCodeValidator, uuidValidator } from "../helpers/joiCommonValidator";
import { BaseValidator } from "../helpers/joiSchemaBuilder";
import type { IFarmAttributes } from "../interfaces";
import { BaseCrudValidator } from "./commandValidator";

const farmBaseSchema = Joi.object<IFarmAttributes & { id?: string; excludeClosedForFarmYearId?: string }>({
    id: uuidValidator(),
    userId: uuidValidator(),
    name: Joi.string().trim().min(1).max(120).optional(),
    landType: enumFieldAlternatives(LAND_TYPE),
    areaValue: Joi.number().positive().precision(3).optional(),
    areaUnit: enumFieldAlternatives(AREA_UNIT),
    pincode: pinCodeValidator().allow("", null),
    state: Joi.string().trim().max(100).allow("", null).optional(),
    district: Joi.string().trim().max(100).allow("", null).optional(),
    taluka: Joi.string().trim().max(100).allow("", null).optional(),
    village: Joi.string().trim().max(120).allow("", null).optional(),
    surveyNo: Joi.string().trim().max(100).allow("", null).optional(),
    khataNo: Joi.string().trim().max(100).allow("", null).optional(),
    notes: Joi.string().trim().max(1000).allow("", null).optional(),
    closedFarmYearIds: Joi.array().items(uuidValidator(true)).optional(),
    status: enumFieldAlternatives(COMMON_STATUS),
    excludeClosedForFarmYearId: uuidValidator().optional(),
});

const yearStatusSchema = Joi.object({
    id: uuidValidator(true),
    farmYearId: uuidValidator(true),
    isClosed: Joi.boolean().required(),
});

class FarmValidator extends BaseCrudValidator<IFarmAttributes & { id?: string; excludeClosedForFarmYearId?: string }> {
    constructor() {
        super(farmBaseSchema, {
            create: {
                required: ["name", "areaValue"],
                forbidden: ["id", "excludeClosedForFarmYearId"],
                customFields: {
                    landType: enumFieldAlternatives(LAND_TYPE).default(LAND_TYPE.OWN),
                    areaUnit: enumFieldAlternatives(AREA_UNIT).default(AREA_UNIT.VIGHA),
                    status: enumFieldAlternatives(COMMON_STATUS).default(COMMON_STATUS.ACTIVE),
                },
            },
            update: {
                forbidden: ["userId", "excludeClosedForFarmYearId"],
            },
            getAll: {
                singleOrArray: ["id", "userId", "name", "landType", "areaUnit", "pincode", "state", "district", "taluka", "village", "status"],
                customFields: {
                    excludeClosedForFarmYearId: uuidValidator().optional(),
                },
            },
            getAllWithPagination: {
                singleOrArray: ["id", "userId", "name", "landType", "areaUnit", "pincode", "state", "district", "taluka", "village", "status"],
                customFields: {
                    excludeClosedForFarmYearId: uuidValidator().optional(),
                },
            },
        });
    }

    yearStatusValidator = BaseValidator.middleware(yearStatusSchema);
}

export const farmValidator = new FarmValidator();
