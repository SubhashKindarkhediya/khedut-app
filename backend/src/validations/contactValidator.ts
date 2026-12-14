import Joi from "joi";
import { COMMON_STATUS, CONTACT_TYPE } from "../constants/app";
import { enumFieldAlternatives, mobileValidator, uuidValidator } from "../helpers/joiCommonValidator";
import type { IContactAttributes } from "../interfaces";
import { BaseCrudValidator } from "./commandValidator";

const contactBaseSchema = Joi.object<IContactAttributes & { id?: string }>({
    id: uuidValidator(),
    userId: uuidValidator(),
    name: Joi.string().trim().min(1).max(120).optional(),
    countryCode: Joi.string().trim().min(1).max(5).optional(),
    phone: mobileValidator().allow("", null),
    contactType: enumFieldAlternatives(CONTACT_TYPE),
    village: Joi.string().trim().max(120).allow("", null).optional(),
    notes: Joi.string().trim().max(1000).allow("", null).optional(),
    isSelf: Joi.boolean().optional(),
    linkedUserId: uuidValidator().allow("", null),
    status: enumFieldAlternatives(COMMON_STATUS),
});

class ContactValidator extends BaseCrudValidator<IContactAttributes & { id?: string }> {
    constructor() {
        super(contactBaseSchema, {
            create: {
                required: ["name"],
                forbidden: ["id"],
                customFields: {
                    countryCode: Joi.string().trim().min(1).max(5).default("+91"),
                    contactType: enumFieldAlternatives(CONTACT_TYPE).default(CONTACT_TYPE.OTHER),
                    isSelf: Joi.boolean().default(false),
                    status: enumFieldAlternatives(COMMON_STATUS).default(COMMON_STATUS.ACTIVE),
                },
            },
            update: {
                forbidden: ["userId", "isSelf"],
            },
            getAll: {
                singleOrArray: ["id", "userId", "name", "phone", "contactType", "village", "status"],
            },
            getAllWithPagination: {
                singleOrArray: ["id", "userId", "name", "phone", "contactType", "village", "status"],
            },
        });
    }
}

export const contactValidator = new ContactValidator();
