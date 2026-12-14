import Joi from "joi";
import { FARM_YEAR_STATUS } from "../constants/app";
import { enumFieldAlternatives, uuidValidator } from "../helpers/joiCommonValidator";
import type { IFarmYearAttributes } from "../interfaces";
import { BaseCrudValidator } from "./commandValidator";

const farmYearBaseSchema = Joi.object<IFarmYearAttributes & { id?: string }>({
    id: uuidValidator(),
    userId: uuidValidator(),
    label: Joi.string().trim().min(2).max(30).optional(),
    startDate: Joi.date().iso().optional(),
    endDate: Joi.date().iso().allow(null).optional(),
    isCurrent: Joi.boolean().optional(),
    status: enumFieldAlternatives(FARM_YEAR_STATUS),
});

class FarmYearValidator extends BaseCrudValidator<IFarmYearAttributes & { id?: string }> {
    constructor() {
        super(farmYearBaseSchema, {
            create: {
                required: ["label", "startDate"],
                forbidden: ["id"],
                customFields: {
                    isCurrent: Joi.boolean().default(true),
                    status: enumFieldAlternatives(FARM_YEAR_STATUS).default(FARM_YEAR_STATUS.OPEN),
                },
            },
            getAll: {
                singleOrArray: ["id", "userId", "label", "status"],
            },
            getAllWithPagination: {
                singleOrArray: ["id", "userId", "label", "status"],
            },
        });
    }
}

export const farmYearValidator = new FarmYearValidator();
