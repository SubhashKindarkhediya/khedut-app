import Joi from "joi";
import { AREA_UNIT, COMMON_STATUS, LAND_TYPE } from "../constants/app";
import { enumFieldAlternatives, pinCodeValidator, uuidValidator } from "../helpers/joiCommonValidator";
import type { IFarmAttributes } from "../interfaces";
import { BaseCrudValidator } from "./commandValidator";

const farmBaseSchema = Joi.object<IFarmAttributes & { id?: string }>({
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
    status: enumFieldAlternatives(COMMON_STATUS),
});

class FarmValidator extends BaseCrudValidator<IFarmAttributes & { id?: string }> {
    constructor() {
        super(farmBaseSchema, {
            create: {
                required: ["name", "areaValue"],
                forbidden: ["id"],
                customFields: {
                    landType: enumFieldAlternatives(LAND_TYPE).default(LAND_TYPE.OWN),
                    areaUnit: enumFieldAlternatives(AREA_UNIT).default(AREA_UNIT.VIGHA),
                    status: enumFieldAlternatives(COMMON_STATUS).default(COMMON_STATUS.ACTIVE),
                },
            },
            update: {
                forbidden: ["userId"],
            },
            getAll: {
                singleOrArray: ["id", "userId", "name", "landType", "areaUnit", "pincode", "state", "district", "taluka", "village", "status"],
            },
            getAllWithPagination: {
                singleOrArray: ["id", "userId", "name", "landType", "areaUnit", "pincode", "state", "district", "taluka", "village", "status"],
            },
        });
    }
}

export const farmValidator = new FarmValidator();
