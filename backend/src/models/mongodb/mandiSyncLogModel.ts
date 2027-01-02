import mongoose, { type Document, Schema } from "mongoose";
import { MANDI_SYNC_STATUS, MANDI_SYNC_TRIGGER } from "../../constants/app";
import type { IMandiSyncLogAttributes } from "../../interfaces";

export interface IMandiSyncLogDocument extends Omit<IMandiSyncLogAttributes, "id">, Document {}

const mandiSyncLogSchema = new Schema<IMandiSyncLogDocument>(
    {
        resourceId: {
            type: String,
            required: true,
            trim: true,
        },
        triggerType: {
            type: String,
            enum: Object.values(MANDI_SYNC_TRIGGER),
            required: true,
            default: MANDI_SYNC_TRIGGER.CRON,
        },
        triggeredByUserId: {
            type: String,
            trim: true,
            default: null,
        },
        startedAt: {
            type: Date,
            required: true,
            default: () => new Date(),
        },
        completedAt: {
            type: Date,
            default: null,
        },
        status: {
            type: String,
            enum: Object.values(MANDI_SYNC_STATUS),
            required: true,
            default: MANDI_SYNC_STATUS.RUNNING,
        },
        totalFetched: {
            type: Number,
            default: 0,
            min: 0,
        },
        totalInserted: {
            type: Number,
            default: 0,
            min: 0,
        },
        totalUpdated: {
            type: Number,
            default: 0,
            min: 0,
        },
        totalSkipped: {
            type: Number,
            default: 0,
            min: 0,
        },
        errorMessage: {
            type: String,
            trim: true,
            default: null,
        },
    },
    {
        timestamps: true,
        collection: "mandi_sync_logs",
    },
);

mandiSyncLogSchema.index({ startedAt: -1 }, { name: "idx_mandi_sync_started_at" });
mandiSyncLogSchema.index({ resourceId: 1, status: 1, startedAt: -1 }, { name: "idx_mandi_sync_resource_status" });

export const MandiSyncLogModel = mongoose.model<IMandiSyncLogDocument>("MandiSyncLog", mandiSyncLogSchema);
