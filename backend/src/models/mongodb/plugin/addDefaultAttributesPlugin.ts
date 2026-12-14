import type { Query, Schema, UpdateQuery } from "mongoose";

export const addDefaultAttributesPlugin = (schema: Schema): void => {
    schema.add({
        createdBy: {
            type: String,
            default: undefined,
        },
        updatedBy: {
            type: String,
            default: undefined,
        },
        deletedBy: {
            type: String,
            default: undefined,
        },
        deletedAt: {
            type: Date,
            default: undefined,
        },
    });

    const attachUpdateAuditFields = function (this: Query<unknown, unknown>, next: () => void): void {
        const options = this.getOptions() as { userId?: string };
        const update = this.getUpdate() as UpdateQuery<Record<string, unknown>> | null;

        if (update && options?.userId) {
            const setPayload = (update.$set ?? {}) as Record<string, unknown>;
            const isSoftDelete = Boolean(setPayload.deletedAt || (update as Record<string, unknown>).deletedAt);

            if (isSoftDelete) {
                if (update.$set) {
                    update.$set.deletedBy = options.userId;
                } else {
                    this.set({ deletedBy: options.userId });
                }
            } else {
                if (update.$set) {
                    update.$set.updatedBy = options.userId;
                } else {
                    this.set({ updatedBy: options.userId });
                }
            }
        }

        next();
    };

    schema.pre("updateOne", attachUpdateAuditFields);
    schema.pre("updateMany", attachUpdateAuditFields);
    schema.pre("findOneAndUpdate", attachUpdateAuditFields);
};
