import type { NextFunction, Request, Response } from "express";
import Joi from "joi";
import { paginationValidators } from "../helpers/joiCommonValidator";
import { BaseValidator, buildSchema } from "../helpers/joiSchemaBuilder";
import type { CrudValidatorRules, SchemaRules } from "../types/commonType";

const mergeStringArrays = (first?: string[], second?: string[]): string[] | undefined => {
    if (!first && !second) {
        return undefined;
    }
    return Array.from(new Set([...(first || []), ...(second || [])]));
};

const collectMissingNestedPaths = (currentValue: unknown, segments: string[], segmentIndex: number, displayPath: string, missingPaths: string[]): void => {
    if (segmentIndex >= segments.length) {
        if (currentValue === undefined || currentValue === null || currentValue === "") {
            missingPaths.push(displayPath);
        }
        return;
    }

    if (currentValue === undefined || currentValue === null) {
        return;
    }

    if (Array.isArray(currentValue)) {
        for (let idx = 0; idx < currentValue.length; idx += 1) {
            collectMissingNestedPaths(currentValue[idx], segments, segmentIndex, `${displayPath}[${idx}]`, missingPaths);
        }
        return;
    }

    if (typeof currentValue !== "object") {
        missingPaths.push(`${displayPath}.${segments.slice(segmentIndex).join(".")}`);
        return;
    }

    const segment = segments[segmentIndex];
    const nextPath = displayPath ? `${displayPath}.${segment}` : segment;
    const nextValue = (currentValue as Record<string, unknown>)[segment];

    if (segmentIndex === segments.length - 1) {
        if (nextValue === undefined || nextValue === null || nextValue === "") {
            missingPaths.push(nextPath);
        }
        return;
    }

    if (nextValue === undefined) {
        if (segmentIndex > 0) {
            missingPaths.push(`${nextPath}.${segments.slice(segmentIndex + 1).join(".")}`);
        }
        return;
    }

    collectMissingNestedPaths(nextValue, segments, segmentIndex + 1, nextPath, missingPaths);
};

export class BaseCrudValidator<TModel = Record<string, unknown>> {
    protected readonly baseSchema: Joi.ObjectSchema<TModel>;
    protected readonly rules: CrudValidatorRules<TModel>;
    protected readonly validationOptions: Joi.ValidationOptions;

    constructor(baseSchema: Joi.ObjectSchema<TModel>, rules: CrudValidatorRules<TModel> = {}, validationOptions: Joi.ValidationOptions = {}) {
        this.baseSchema = baseSchema;
        this.rules = rules;
        this.validationOptions = validationOptions;
    }

    protected mergeRules(defaultRules: SchemaRules<TModel> = {}, overrideRules: SchemaRules<TModel> = {}): SchemaRules<TModel> {
        return {
            required: mergeStringArrays(defaultRules.required as string[], overrideRules.required as string[]),
            optional: mergeStringArrays(defaultRules.optional as string[], overrideRules.optional as string[]),
            allowNull: mergeStringArrays(defaultRules.allowNull as string[], overrideRules.allowNull as string[]),
            forbidden: mergeStringArrays(defaultRules.forbidden as string[], overrideRules.forbidden as string[]),
            singleOrArray: mergeStringArrays(defaultRules.singleOrArray as string[], overrideRules.singleOrArray as string[]),
            singleOrArrayOrNull: mergeStringArrays(defaultRules.singleOrArrayOrNull as string[], overrideRules.singleOrArrayOrNull as string[]),
            nestedRequired: mergeStringArrays(defaultRules.nestedRequired, overrideRules.nestedRequired),
            customFields: {
                ...(defaultRules.customFields || {}),
                ...(overrideRules.customFields || {}),
            },
        };
    }

    protected applyNestedRequired(schema: Joi.ObjectSchema<TModel>, paths?: string[]): Joi.ObjectSchema<TModel> {
        if (!paths || paths.length === 0) {
            return schema;
        }

        return schema.custom((value: Record<string, unknown>, helpers: Joi.CustomHelpers) => {
            const missingPaths: string[] = [];

            for (const path of paths) {
                const segments = path.split(".").filter(Boolean);
                if (segments.length === 0) {
                    continue;
                }
                collectMissingNestedPaths(value, segments, 0, "", missingPaths);
            }

            if (missingPaths.length > 0) {
                const message = missingPaths.map((missingPath) => `"${missingPath}" is required`).join(", ");
                return helpers.message({ custom: message });
            }

            return value;
        });
    }

    protected applyDefaultIdRule(override?: SchemaRules<TModel>): SchemaRules<TModel> {
        const hasExplicitIdRule = override?.required?.includes("id") || override?.optional?.includes("id") || override?.forbidden?.includes("id");

        const defaultRules: SchemaRules<TModel> = hasExplicitIdRule ? {} : { required: ["id"] };
        return this.mergeRules(defaultRules, override);
    }

    protected buildOperationSchema(rules: SchemaRules<TModel>, stripDefaults: boolean): Joi.ObjectSchema<TModel> {
        const built = buildSchema(this.baseSchema, rules, { stripDefaults });
        return this.applyNestedRequired(built, rules.nestedRequired);
    }

    public createValidator = (req: Request, _res: Response, next: NextFunction): void => {
        try {
            const rules = this.rules.create || {};
            const schema = this.buildOperationSchema(rules, false);
            BaseValidator.validate(schema, req, this.validationOptions);
            next();
        } catch (error) {
            next(error);
        }
    };

    public updateValidator = (req: Request, _res: Response, next: NextFunction): void => {
        try {
            const rules = this.applyDefaultIdRule(this.rules.update);
            const schema = this.buildOperationSchema(rules, true);
            BaseValidator.validate(schema, req, this.validationOptions);
            next();
        } catch (error) {
            next(error);
        }
    };

    public deleteValidator = (req: Request, _res: Response, next: NextFunction): void => {
        try {
            const rules = this.applyDefaultIdRule(this.rules.delete);
            const schema = this.buildOperationSchema(rules, true);
            BaseValidator.validate(schema, req, this.validationOptions);
            next();
        } catch (error) {
            next(error);
        }
    };

    public getByIdValidator = (req: Request, _res: Response, next: NextFunction): void => {
        try {
            const rules = this.applyDefaultIdRule(this.rules.getById);
            const schema = this.buildOperationSchema(rules, true);
            BaseValidator.validate(schema, req, this.validationOptions);
            next();
        } catch (error) {
            next(error);
        }
    };

    public getAllValidator = (req: Request, _res: Response, next: NextFunction): void => {
        try {
            const defaultRules: SchemaRules<TModel> = {
                customFields: {
                    ...paginationValidators,
                    isPaginate: Joi.boolean().default(false),
                },
            };
            const mergedRules = this.mergeRules(defaultRules, this.rules.getAll);
            const schema = this.buildOperationSchema(mergedRules, true);
            BaseValidator.validate(schema, req, this.validationOptions);
            next();
        } catch (error) {
            next(error);
        }
    };

    public getAllWithPaginationValidator = (req: Request, _res: Response, next: NextFunction): void => {
        try {
            const defaultRules: SchemaRules<TModel> = {
                customFields: {
                    ...paginationValidators,
                    isPaginate: Joi.boolean().default(true),
                },
            };
            const overrideRules = this.rules.getAllWithPagination || this.rules.getAll;
            const mergedRules = this.mergeRules(defaultRules, overrideRules);
            const schema = this.buildOperationSchema(mergedRules, true);
            BaseValidator.validate(schema, req, this.validationOptions);
            next();
        } catch (error) {
            next(error);
        }
    };
}
