import Joi from "joi";
import { APP_LANGUAGE, OTP_PURPOSE } from "../constants/app";
import { enumFieldAlternatives, mobileValidator } from "../helpers/joiCommonValidator";
import { BaseValidator } from "../helpers/joiSchemaBuilder";

const sendOtpSchema = Joi.object({
    countryCode: Joi.string().trim().min(1).max(5).default("+91"),
    phone: mobileValidator(true),
    purpose: enumFieldAlternatives(OTP_PURPOSE).default(OTP_PURPOSE.LOGIN),
});

const verifyOtpSchema = Joi.object({
    countryCode: Joi.string().trim().min(1).max(5).default("+91"),
    phone: mobileValidator(true),
    otpCode: Joi.string()
        .trim()
        .pattern(/^\d{4,10}$/)
        .required()
        .messages({
            "string.pattern.base": "{{#label}} must be a valid numeric OTP",
        }),
    purpose: enumFieldAlternatives(OTP_PURPOSE).default(OTP_PURPOSE.LOGIN),
    language: enumFieldAlternatives(APP_LANGUAGE),
});

const refreshTokenSchema = Joi.object({
    refreshToken: Joi.string().trim().required(),
});

export const authValidator = {
    sendOtpValidator: BaseValidator.middleware(sendOtpSchema),
    verifyOtpValidator: BaseValidator.middleware(verifyOtpSchema),
    refreshTokenValidator: BaseValidator.middleware(refreshTokenSchema),
};
