import Joi from "joi";
import { AREA_UNIT, CROP_STATUS, CROP_TYPE, SEASON_TYPE } from "../constants/app";
import { enumFieldAlternatives, uuidValidator } from "../helpers/joiCommonValidator";
import type { ICropAttributes } from "../interfaces";
import { BaseCrudValidator } from "./commandValidator";

const cropBaseSchema = Joi.object<ICropAttributes & { id?: string; includeDetails?: boolean }>({
    id: uuidValidator(),
    userId: uuidValidator(),
    farmId: uuidValidator(),
    farmYearId: uuidValidator(),
    seasonType: enumFieldAlternatives(SEASON_TYPE),
    seasons: Joi.array().items(enumFieldAlternatives(SEASON_TYPE)).min(1).unique().optional(),
    cropCode: enumFieldAlternatives(CROP_TYPE),
    cropName: Joi.string().trim().min(1).max(120).optional(),
    variety: Joi.string().trim().max(120).allow("", null).optional(),
    areaValue: Joi.number().positive().precision(3).allow(null).optional(),
    areaUnit: enumFieldAlternatives(AREA_UNIT),
    sowingDate: Joi.date().iso().allow(null).optional(),
    harvestDate: Joi.date().iso().allow(null).optional(),
    status: enumFieldAlternatives(CROP_STATUS),
    isIntercrop: Joi.boolean().optional(),
    parentCropId: uuidValidator().allow("", null).optional(),
    notes: Joi.string().trim().max(1000).allow("", null).optional(),
});

class CropValidator extends BaseCrudValidator<ICropAttributes & { id?: string; includeDetails?: boolean }> {
    constructor() {
        super(cropBaseSchema, {
            create: {
                required: ["farmId", "farmYearId", "cropName"],
                forbidden: ["id"],
                customFields: {
                    cropCode: enumFieldAlternatives(CROP_TYPE).default(CROP_TYPE.OTHER),
                    status: enumFieldAlternatives(CROP_STATUS).default(CROP_STATUS.ACTIVE),
                    isIntercrop: Joi.boolean().default(false),
                },
            },
            update: {
                forbidden: ["userId"],
            },
            getById: {
                customFields: {
                    includeDetails: Joi.boolean().optional(),
                },
            },
            getAll: {
                singleOrArray: ["id", "userId", "farmId", "farmYearId", "seasonType", "cropCode", "cropName", "areaUnit", "status"],
                customFields: {
                    includeDetails: Joi.boolean().optional(),
                },
            },
            getAllWithPagination: {
                singleOrArray: ["id", "userId", "farmId", "farmYearId", "seasonType", "cropCode", "cropName", "areaUnit", "status"],
                customFields: {
                    includeDetails: Joi.boolean().optional(),
                },
            },
        });
    }
}

export const cropValidator = new CropValidator();
