import type { Aggregate, PipelineStage, Query, Schema } from "mongoose";
import { Types } from "mongoose";

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        return false;
    }
    if (value instanceof Types.ObjectId || value instanceof Date || value instanceof RegExp) {
        return false;
    }
    const proto = Object.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
};

const rewriteIdKeys = (input: unknown): unknown => {
    if (Array.isArray(input)) {
        return input.map((item) => rewriteIdKeys(item));
    }

    if (!isPlainObject(input)) {
        return input;
    }

    const output: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(input)) {
        const targetKey = key === "id" ? "_id" : key;
        output[targetKey] = rewriteIdKeys(value);
    }
    return output;
};

const hasExplicitSoftDeleteFilter = (filter: Record<string, unknown>): boolean => {
    if ("deletedAt" in filter || "deletedBy" in filter) {
        return true;
    }

    for (const key of ["$and", "$or", "$nor"]) {
        const nested = filter[key];
        if (Array.isArray(nested)) {
            if (nested.some((item) => isPlainObject(item) && hasExplicitSoftDeleteFilter(item))) {
                return true;
            }
        }
    }

    return false;
};

const transformMatchStage = (matchObj: Record<string, unknown>): Record<string, unknown> => {
    const rewritten = rewriteIdKeys(matchObj) as Record<string, unknown>;
    if (!hasExplicitSoftDeleteFilter(rewritten)) {
        rewritten.deletedAt = { $exists: false };
    }
    return rewritten;
};

const transformAggregatePipeline = (pipeline: PipelineStage[]): PipelineStage[] => {
    let hasTopLevelMatch = false;

    const transformed = pipeline.map((stage, index) => {
        if ("$match" in stage && isPlainObject(stage.$match)) {
            if (index === 0) {
                hasTopLevelMatch = true;
            }
            return {
                ...stage,
                $match: transformMatchStage(stage.$match),
            };
        }

        if ("$lookup" in stage && isPlainObject(stage.$lookup)) {
            const lookup = { ...stage.$lookup };
            if (Array.isArray(lookup.pipeline)) {
                let lookupHasMatch = false;
                const mappedLookupPipeline = (lookup.pipeline as PipelineStage[]).map((subStage) => {
                    if ("$match" in subStage && isPlainObject(subStage.$match)) {
                        lookupHasMatch = true;
                        return {
                            ...subStage,
                            $match: transformMatchStage(subStage.$match),
                        };
                    }
                    return subStage;
                });

                if (!lookupHasMatch) {
                    mappedLookupPipeline.unshift({ $match: { deletedAt: { $exists: false } } });
                }

                lookup.pipeline = mappedLookupPipeline as Exclude<PipelineStage, PipelineStage.Merge | PipelineStage.Out>[];
            }
            return { $lookup: lookup } as PipelineStage;
        }

        return stage;
    });

    if (!hasTopLevelMatch) {
        const firstStage = transformed[0] as Record<string, unknown> | undefined;
        const startsWithGeoNear = Boolean(firstStage && "$geoNear" in firstStage);
        if (!startsWithGeoNear) {
            transformed.unshift({ $match: { deletedAt: { $exists: false } } });
        }
    }

    return transformed;
};

export const transformIdInQueryPlugin = (schema: Schema): void => {
    const applyFilterTransform = function (this: Query<unknown, unknown>, next: () => void): void {
        const currentFilter = this.getFilter() as Record<string, unknown>;
        const rewrittenFilter = rewriteIdKeys(currentFilter) as Record<string, unknown>;

        if (!hasExplicitSoftDeleteFilter(rewrittenFilter)) {
            rewrittenFilter.deletedAt = { $exists: false };
        }

        this.setQuery(rewrittenFilter);
        next();
    };

    const queryHooks = ["find", "findOne", "findOneAndUpdate", "updateOne", "updateMany", "deleteOne", "deleteMany", "countDocuments"] as const;

    for (const hook of queryHooks) {
        schema.pre(hook, applyFilterTransform);
    }

    schema.pre("aggregate", function (this: Aggregate<unknown[]>, next: () => void): void {
        const pipeline = this.pipeline();
        const transformed = transformAggregatePipeline(pipeline);
        pipeline.splice(0, pipeline.length, ...transformed);
        next();
    });
};
