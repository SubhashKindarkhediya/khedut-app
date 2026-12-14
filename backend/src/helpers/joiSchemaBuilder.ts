import type { NextFunction, Request, Response } from "express";
import Joi from "joi";
import { HTTP_STATUS } from "../constants/app";
import type { SchemaRules } from "../types/commonType";
import { ApiError } from "./apiError";

export interface BuildSchemaOptions {
    stripDefaults?: boolean;
}

const stripBaseSchemaDefaults = <TModel>(schema: Joi.ObjectSchema<TModel>): Joi.ObjectSchema<TModel> => {
    const described = schema.describe();
    const keys = described.keys ? Object.keys(described.keys) : [];
    if (keys.length === 0) {
        return schema;
    }
    return schema.fork(keys, (fieldSchema) => fieldSchema.prefs({ noDefaults: true }));
};

export const buildSchema = <TModel = Record<string, unknown>>(baseSchema: Joi.ObjectSchema<TModel>, rules: SchemaRules<TModel> = {}, options: BuildSchemaOptions = {}): Joi.ObjectSchema<TModel> => {
    let schema = options.stripDefaults ? stripBaseSchemaDefaults(baseSchema) : baseSchema;

    if (rules.required && rules.required.length > 0) {
        schema = schema.fork(rules.required as string[], (fieldSchema) => fieldSchema.required());
    }

    if (rules.optional && rules.optional.length > 0) {
        schema = schema.fork(rules.optional as string[], (fieldSchema) => fieldSchema.optional());
    }

    if (rules.allowNull && rules.allowNull.length > 0) {
        schema = schema.fork(rules.allowNull as string[], (fieldSchema) => fieldSchema.allow(null));
    }

    if (rules.forbidden && rules.forbidden.length > 0) {
        schema = schema.fork(rules.forbidden as string[], (fieldSchema) => fieldSchema.forbidden());
    }

    if (rules.singleOrArray && rules.singleOrArray.length > 0) {
        schema = schema.fork(rules.singleOrArray as string[], (fieldSchema) => Joi.alternatives().try(fieldSchema, Joi.array().items(fieldSchema)));
    }

    if (rules.singleOrArrayOrNull && rules.singleOrArrayOrNull.length > 0) {
        schema = schema.fork(rules.singleOrArrayOrNull as string[], (fieldSchema) => Joi.alternatives().try(fieldSchema, Joi.array().items(fieldSchema), Joi.valid(null)));
    }

    if (rules.customFields && Object.keys(rules.customFields).length > 0) {
        schema = schema.append(rules.customFields);
    }

    return schema;
};

// biome-ignore lint/complexity/noStaticOnlyClass: Required BaseValidator class API
export class BaseValidator {
    public static validate(schema: Joi.Schema, req: Request, options: Joi.ValidationOptions = {}): Record<string, unknown> {
        const payload = {
            ...(req.body && typeof req.body === "object" ? req.body : {}),
            ...(req.query && typeof req.query === "object" ? req.query : {}),
            ...(req.params && typeof req.params === "object" ? req.params : {}),
        };

        const mergedOptions: Joi.ValidationOptions = {
            abortEarly: false,
            allowUnknown: false,
            ...options,
        };

        const { error, value } = schema.validate(payload, mergedOptions);

        if (error) {
            const messages = error.details.map((detail) => detail.message).join(", ");
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, messages, true, error.details);
        }

        req.body = value;
        return value as Record<string, unknown>;
    }

    public static middleware(schema: Joi.Schema, options: Joi.ValidationOptions = {}) {
        return (req: Request, _res: Response, next: NextFunction): void => {
            try {
                BaseValidator.validate(schema, req, options);
                next();
            } catch (err) {
                next(err);
            }
        };
    }
}
