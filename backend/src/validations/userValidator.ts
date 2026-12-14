import Joi from "joi";
import { APP_LANGUAGE, COMMON_STATUS, USER_TYPE } from "../constants/app";
import { enumFieldAlternatives, mobileValidator, pinCodeValidator, uuidValidator } from "../helpers/joiCommonValidator";
import type { IUserAttributes } from "../interfaces";
import { BaseCrudValidator } from "./commandValidator";

const userBaseSchema = Joi.object<IUserAttributes & { id?: string }>({
    id: uuidValidator(),
    countryCode: Joi.string().trim().min(1).max(5).optional(),
    phone: mobileValidator(),
    name: Joi.string().trim().allow("", null).optional(),
    language: enumFieldAlternatives(APP_LANGUAGE),
    userType: enumFieldAlternatives(USER_TYPE),
    village: Joi.string().trim().allow("", null).optional(),
    taluka: Joi.string().trim().allow("", null).optional(),
    district: Joi.string().trim().allow("", null).optional(),
    state: Joi.string().trim().allow("", null).optional(),
    pincode: pinCodeValidator().allow("", null),
    profileImage: Joi.string().trim().allow("", null).optional(),
    isProfileComplete: Joi.boolean().optional(),
    status: enumFieldAlternatives(COMMON_STATUS),
});

class UserValidator extends BaseCrudValidator<IUserAttributes & { id?: string }> {
    constructor() {
        super(userBaseSchema, {
            create: {
                required: ["phone"],
                forbidden: ["id"],
                customFields: {
                    countryCode: Joi.string().trim().min(1).max(5).default("+91"),
                    language: enumFieldAlternatives(APP_LANGUAGE).default(APP_LANGUAGE.GU),
                    userType: enumFieldAlternatives(USER_TYPE).default(USER_TYPE.FARMER),
                    isProfileComplete: Joi.boolean().default(false),
                    status: enumFieldAlternatives(COMMON_STATUS).default(COMMON_STATUS.ACTIVE),
                },
            },
            getAll: {
                singleOrArray: ["id", "countryCode", "phone", "language", "userType", "village", "taluka", "district", "state", "pincode", "status"],
            },
            getAllWithPagination: {
                singleOrArray: ["id", "countryCode", "phone", "language", "userType", "village", "taluka", "district", "state", "pincode", "status"],
            },
        });
    }
}

export const userValidator = new UserValidator();
