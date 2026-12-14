import type { Query, Schema } from "mongoose";
import { Types } from "mongoose";

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        return false;
    }
    if (value instanceof Types.ObjectId || value instanceof Date || value instanceof RegExp || Buffer.isBuffer(value)) {
        return false;
    }
    const proto = Object.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
};

export const transformLeanDocument = (value: unknown): unknown => {
    if (Array.isArray(value)) {
        return value.map((item) => transformLeanDocument(item));
    }

    if (value instanceof Types.ObjectId) {
        return value.toString();
    }

    if (!isPlainObject(value)) {
        return value;
    }

    const result: Record<string, unknown> = {};

    for (const [key, val] of Object.entries(value)) {
        if (key === "__v") {
            continue;
        }
        if (key === "_id") {
            result.id = val instanceof Types.ObjectId ? val.toString() : val;
            continue;
        }
        result[key] = transformLeanDocument(val);
    }

    return result;
};

const transformDocumentOutput = (_doc: unknown, ret: Record<string, unknown>): Record<string, unknown> => {
    return transformLeanDocument(ret) as Record<string, unknown>;
};

const transformObjectInPlace = (target: Record<string, unknown>): Record<string, unknown> => {
    const transformed = transformLeanDocument(target) as Record<string, unknown>;
    for (const key of Object.keys(target)) {
        delete target[key];
    }
    Object.assign(target, transformed);
    return target;
};

export const transformIdInResponsePlugin = (schema: Schema): void => {
    schema.set("toJSON", {
        virtuals: true,
        transform: transformDocumentOutput,
    });

    schema.set("toObject", {
        virtuals: true,
        transform: transformDocumentOutput,
    });

    schema.pre(/^find/, function (this: Query<unknown, unknown>, next: () => void): void {
        const options = this.getOptions();
        if (options.lean === undefined) {
            this.lean(true);
        }
        next();
    });

    schema.post(/^find/, function (this: Query<unknown, unknown>, result: unknown): unknown {
        if (!result) {
            return result;
        }

        const options = this.getOptions();
        if (options.lean === false) {
            return result;
        }

        if (Array.isArray(result)) {
            for (let i = 0; i < result.length; i++) {
                result[i] = isPlainObject(result[i]) ? transformObjectInPlace(result[i]) : transformLeanDocument(result[i]);
            }
            return result;
        }

        if (isPlainObject(result)) {
            return transformObjectInPlace(result);
        }

        return result;
    });
};
