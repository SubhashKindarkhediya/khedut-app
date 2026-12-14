import mongoose, { type Document, Schema } from "mongoose";
import { AUDIT_ACTION, AUDIT_ENTITY_TYPE } from "../../constants/app";
import type { IAuditLogAttributes } from "../../interfaces";

export interface IAuditLogDocument extends Omit<IAuditLogAttributes, "id">, Document {}

const auditLogSchema = new Schema<IAuditLogDocument>(
    {
        ownerUserId: {
            type: String,
            required: true,
            trim: true,
            index: true,
        },
        actorUserId: {
            type: String,
            required: true,
            trim: true,
            index: true,
        },
        entityType: {
            type: String,
            enum: Object.values(AUDIT_ENTITY_TYPE),
            required: true,
            index: true,
        },
        entityId: {
            type: String,
            required: true,
            trim: true,
            index: true,
        },
        action: {
            type: String,
            enum: Object.values(AUDIT_ACTION),
            required: true,
            index: true,
        },
        farmId: {
            type: String,
            trim: true,
            default: null,
            index: true,
        },
        farmYearId: {
            type: String,
            trim: true,
            default: null,
            index: true,
        },
        summary: {
            type: String,
            trim: true,
            default: null,
        },
        beforeData: {
            type: Schema.Types.Mixed,
            default: null,
        },
        afterData: {
            type: Schema.Types.Mixed,
            default: null,
        },
        changedFields: {
            type: [String],
            default: [],
        },
        ipAddress: {
            type: String,
            trim: true,
            default: null,
        },
        userAgent: {
            type: String,
            trim: true,
            default: null,
        },
    },
    {
        timestamps: true,
        collection: "audit_logs",
    },
);

auditLogSchema.index({ ownerUserId: 1, createdAt: -1 }, { name: "idx_audit_owner_created" });
auditLogSchema.index({ entityType: 1, entityId: 1, createdAt: -1 }, { name: "idx_audit_entity_created" });
auditLogSchema.index({ ownerUserId: 1, farmId: 1, farmYearId: 1, createdAt: -1 }, { name: "idx_audit_owner_farm_year_created" });

export const AuditLogModel = mongoose.model<IAuditLogDocument>("AuditLog", auditLogSchema);
