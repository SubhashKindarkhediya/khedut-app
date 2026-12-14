import Joi from "joi";
import { OTP_PURPOSE } from "../constants/app";
import { enumFieldAlternatives, mobileValidator, uuidValidator } from "../helpers/joiCommonValidator";
import type { IOtpVerificationAttributes } from "../interfaces";
import { BaseCrudValidator } from "./commandValidator";

const otpVerificationBaseSchema = Joi.object<IOtpVerificationAttributes & { id?: string }>({
    id: uuidValidator(),
    countryCode: Joi.string().trim().min(1).max(5).optional(),
    phone: mobileValidator(),
    otpCode: Joi.string().trim().min(4).max(10).optional(),
    purpose: enumFieldAlternatives(OTP_PURPOSE),
    expiresAt: Joi.date().iso().optional(),
    attempts: Joi.number().integer().min(0).optional(),
    isVerified: Joi.boolean().optional(),
    verifiedAt: Joi.date().iso().allow(null).optional(),
});

class OtpVerificationValidator extends BaseCrudValidator<IOtpVerificationAttributes & { id?: string }> {
    constructor() {
        super(otpVerificationBaseSchema, {
            create: {
                required: ["phone"],
                forbidden: ["id"],
                customFields: {
                    countryCode: Joi.string().trim().min(1).max(5).default("+91"),
                    otpCode: Joi.string().trim().min(4).max(10).default("555555"),
                    purpose: enumFieldAlternatives(OTP_PURPOSE).default(OTP_PURPOSE.LOGIN),
                    expiresAt: Joi.date()
                        .iso()
                        .default(() => new Date(Date.now() + 5 * 60 * 1000)),
                    attempts: Joi.number().integer().min(0).default(0),
                    isVerified: Joi.boolean().default(false),
                },
            },
            getAll: {
                singleOrArray: ["id", "countryCode", "phone", "purpose", "isVerified"],
            },
            getAllWithPagination: {
                singleOrArray: ["id", "countryCode", "phone", "purpose", "isVerified"],
            },
        });
    }
}

export const otpVerificationValidator = new OtpVerificationValidator();
