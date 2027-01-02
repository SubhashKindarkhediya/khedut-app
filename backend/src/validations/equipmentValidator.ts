import Joi from "joi";
import { COMMON_STATUS, EQUIPMENT_CATEGORY } from "../constants/app";
import { enumFieldAlternatives, uuidValidator } from "../helpers/joiCommonValidator";
import type { IEquipmentAttributes } from "../interfaces";
import { BaseCrudValidator } from "./commandValidator";

const equipmentBaseSchema = Joi.object<IEquipmentAttributes & { id?: string }>({
    id: uuidValidator(),
    userId: uuidValidator(),
    name: Joi.string().trim().optional(),
    category: enumFieldAlternatives(EQUIPMENT_CATEGORY),
    brandModel: Joi.string().trim().max(120).allow("", null).optional(),
    notes: Joi.string().trim().max(1000).allow("", null).optional(),
    status: enumFieldAlternatives(COMMON_STATUS),
});

class EquipmentValidator extends BaseCrudValidator<IEquipmentAttributes & { id?: string }> {
    constructor() {
        super(equipmentBaseSchema, {
            create: {
                required: ["name", "category"],
                forbidden: ["id"],
                customFields: {
                    category: enumFieldAlternatives(EQUIPMENT_CATEGORY, true),
                    status: enumFieldAlternatives(COMMON_STATUS).default(COMMON_STATUS.ACTIVE),
                },
            },
            update: {
                forbidden: ["userId"],
            },
            getAll: {
                singleOrArray: ["id", "userId", "name", "category", "brandModel", "status"],
            },
            getAllWithPagination: {
                singleOrArray: ["id", "userId", "name", "category", "brandModel", "status"],
            },
        });
    }
}

export const equipmentValidator = new EquipmentValidator();
