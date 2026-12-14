import Joi from "joi";

export const MONGO_OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;
export const UUID_V4_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const MOBILE_REGEX = /^[6-9]\d{9}$/;
export const PIN_CODE_REGEX = /^[1-9][0-9]{5}$/;
export const SORT_PATTERN_REGEX = /^(-?[a-zA-Z0-9_.]+)(,-?[a-zA-Z0-9_.]+)*$/;

export const isValidMongoDbId = (value: string): boolean => {
    return MONGO_OBJECT_ID_REGEX.test(value);
};

export const objectIdValidator = (isRequired = false): Joi.StringSchema => {
    const base = Joi.string().trim().pattern(MONGO_OBJECT_ID_REGEX).messages({
        "string.pattern.base": "{{#label}} must be a valid 24-character MongoDB ObjectId",
    });
    return isRequired ? base.required() : base.optional();
};

export const objectIdAlternatives = (isRequired = false, allowArray = true): Joi.Schema => {
    const single = Joi.string().trim().pattern(MONGO_OBJECT_ID_REGEX).messages({
        "string.pattern.base": "{{#label}} must be a valid 24-character MongoDB ObjectId",
    });
    const schema = allowArray ? Joi.alternatives().try(single, Joi.array().items(single).min(1)) : single;
    return isRequired ? schema.required() : schema.optional();
};

export const uuidValidator = (isRequired = false): Joi.StringSchema => {
    const base = Joi.string()
        .trim()
        .guid({ version: ["uuidv4", "uuidv1", "uuidv5"] })
        .messages({
            "string.guid": "{{#label}} must be a valid UUID",
        });
    return isRequired ? base.required() : base.optional();
};

export const uuidAlternatives = (isRequired = false, allowArray = true): Joi.Schema => {
    const single = Joi.string()
        .trim()
        .guid({ version: ["uuidv4", "uuidv1", "uuidv5"] })
        .messages({
            "string.guid": "{{#label}} must be a valid UUID",
        });
    const schema = allowArray ? Joi.alternatives().try(single, Joi.array().items(single).min(1)) : single;
    return isRequired ? schema.required() : schema.optional();
};

export const enumFieldAlternatives = (enumObj: Record<string, string | number>, isRequired = false, allowArray = false): Joi.Schema => {
    const enumValues = Object.values(enumObj);
    const single = Joi.valid(...enumValues);
    const schema = allowArray ? Joi.alternatives().try(single, Joi.array().items(single).min(1)) : single;
    return isRequired ? schema.required() : schema.optional();
};

export const emailValidator = (isRequired = false): Joi.StringSchema => {
    const base = Joi.string()
        .trim()
        .lowercase()
        .email({ tlds: { allow: false } });
    return isRequired ? base.required() : base.optional();
};

export const mobileValidator = (isRequired = false): Joi.StringSchema => {
    const base = Joi.string().trim().pattern(MOBILE_REGEX).messages({
        "string.pattern.base": "{{#label}} must be a valid 10-digit mobile number",
    });
    return isRequired ? base.required() : base.optional();
};

export const pinCodeValidator = (isRequired = false): Joi.StringSchema => {
    const base = Joi.string().trim().pattern(PIN_CODE_REGEX).messages({
        "string.pattern.base": "{{#label}} must be a valid 6-digit PIN code",
    });
    return isRequired ? base.required() : base.optional();
};

export const paginationValidators = {
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).default(10),
    search: Joi.string().trim().allow("").optional(),
    isPaginate: Joi.boolean().default(true),
    order: Joi.array()
        .items(Joi.array().ordered(Joi.string().trim().required(), Joi.string().valid("ASC", "DESC", "asc", "desc").required()))
        .optional(),
    sort: Joi.string().trim().pattern(SORT_PATTERN_REGEX).optional().messages({
        "string.pattern.base": "sort must be a comma-separated list of fields optionally prefixed with '-'",
    }),
};

export const reportGenerateSchema = Joi.object({
    startDate: Joi.date().iso().optional(),
    endDate: Joi.date().iso().min(Joi.ref("startDate")).optional(),
    startTime: Joi.string().trim().optional(),
    endTime: Joi.string().trim().optional(),
    tableTitle: Joi.string().trim().optional(),
    isExportReport: Joi.boolean().default(false),
    search: Joi.string().trim().allow("").optional(),
    order: paginationValidators.order,
    columns: Joi.array()
        .items(
            Joi.object({
                title: Joi.string().trim().required(),
                field: Joi.string().trim().required(),
                joinContent: Joi.string().optional(),
                default: Joi.any().optional(),
            }),
        )
        .optional(),
});
