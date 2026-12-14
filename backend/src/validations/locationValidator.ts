import Joi from "joi";
import { pinCodeValidator } from "../helpers/joiCommonValidator";
import { BaseValidator } from "../helpers/joiSchemaBuilder";

const lookupPincodeSchema = Joi.object({
    pincode: pinCodeValidator(true),
});

const searchLocationSchema = Joi.object({
    q: Joi.string().trim().min(2).max(100).required(),
    state: Joi.string().trim().max(50).optional(),
    district: Joi.string().trim().max(50).optional(),
    limit: Joi.number().integer().min(1).max(100).default(20),
});

export const locationValidator = {
    lookupPincodeValidator: BaseValidator.middleware(lookupPincodeSchema),
    searchLocationValidator: BaseValidator.middleware(searchLocationSchema),
};
