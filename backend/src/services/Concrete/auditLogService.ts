import type { FilterQuery, Model } from "mongoose";
import { injectable } from "tsyringe";
import { logger } from "../../configs/logger";
import { HTTP_STATUS } from "../../constants/app";
import { AUDIT_LOG_ERROR_MESSAGES } from "../../constants/errorMessages";
import { ApiError } from "../../helpers/apiError";
import { normalizeOptionalString, normalizeToArray } from "../../helpers/utils";
import type { IAuditLogAttributes } from "../../interfaces";
import { AuditLogModel } from "../../models/mongodb/auditLogModel";
import type { TAuditLogFilterReqData, TAuditLogRecordInput } from "../../types";
import type { IAuditLogRecordOptions, IAuditLogService } from "../Contracts/IAuditLogService";
import type { IMongooseFindOptions } from "../Contracts/IMongooseCommonService";
import { MongooseCommonService } from "./mongooseCommonService";

const IGNORED_DIFF_KEYS = new Set(["createdAt", "updatedAt", "deletedAt", "createdBy", "updatedBy", "deletedBy", "__v"]);

const toSnapshotObject = (input: unknown): Record<string, unknown> | null => {
    if (input === null || input === undefined) {
        return null;
    }

    const candidate = input as { toJSON?: () => unknown };
    const raw = typeof candidate.toJSON === "function" ? candidate.toJSON() : input;

    if (typeof raw !== "object" || raw === null) {
        return null;
    }

    return JSON.parse(JSON.stringify(raw)) as Record<string, unknown>;
};

const computeChangedFields = (beforeData: Record<string, unknown> | null, afterData: Record<string, unknown> | null): string[] => {
    if (!beforeData && !afterData) {
        return [];
    }
    if (!beforeData || !afterData) {
        const source = afterData ?? beforeData ?? {};
        return Object.keys(source).filter((key) => !IGNORED_DIFF_KEYS.has(key));
    }

    const allKeys = new Set([...Object.keys(beforeData), ...Object.keys(afterData)]);
    const changed: string[] = [];

    for (const key of allKeys) {
        if (IGNORED_DIFF_KEYS.has(key)) {
            continue;
        }
        if (JSON.stringify(beforeData[key] ?? null) !== JSON.stringify(afterData[key] ?? null)) {
            changed.push(key);
        }
    }

    return changed;
};

@injectable()
export class AuditLogService extends MongooseCommonService<IAuditLogAttributes> implements IAuditLogService {
    constructor() {
        super(AuditLogModel as unknown as Model<IAuditLogAttributes>);
    }

    getFilter(reqData: TAuditLogFilterReqData): {
        filter: FilterQuery<IAuditLogAttributes>;
        options: IMongooseFindOptions<IAuditLogAttributes>;
    } {
        const filter: FilterQuery<IAuditLogAttributes> = {};

        if (reqData.id !== undefined) {
            filter._id = { $in: normalizeToArray(reqData.id) };
        }
        if (reqData.ownerUserId !== undefined) {
            filter.ownerUserId = { $in: normalizeToArray(reqData.ownerUserId) };
        }
        if (reqData.actorUserId !== undefined) {
            filter.actorUserId = { $in: normalizeToArray(reqData.actorUserId) };
        }
        if (reqData.entityType !== undefined) {
            filter.entityType = { $in: normalizeToArray(reqData.entityType) };
        }
        if (reqData.entityId !== undefined) {
            filter.entityId = { $in: normalizeToArray(reqData.entityId) };
        }
        if (reqData.action !== undefined) {
            filter.action = { $in: normalizeToArray(reqData.action) };
        }
        if (reqData.farmId !== undefined) {
            filter.farmId = { $in: normalizeToArray(reqData.farmId) };
        }
        if (reqData.farmYearId !== undefined) {
            filter.farmYearId = { $in: normalizeToArray(reqData.farmYearId) };
        }

        if (reqData.startDate !== undefined || reqData.endDate !== undefined) {
            const createdAtFilter: Record<string, Date> = {};
            if (reqData.startDate) {
                createdAtFilter.$gte = new Date(reqData.startDate);
            }
            if (reqData.endDate) {
                const end = new Date(reqData.endDate);
                end.setHours(23, 59, 59, 999);
                createdAtFilter.$lte = end;
            }
            filter.createdAt = createdAtFilter;
        }

        if (typeof reqData.search === "string" && reqData.search.trim().length > 0) {
            const regex = new RegExp(reqData.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
            filter.$or = [{ summary: regex }, { entityId: regex }, { changedFields: regex }];
        }

        const options: IMongooseFindOptions<IAuditLogAttributes> = {
            ...(reqData.page !== undefined ? { page: Number(reqData.page) } : {}),
            ...(reqData.limit !== undefined ? { limit: Number(reqData.limit) } : {}),
            ...(reqData.sort !== undefined ? { sort: reqData.sort } : {}),
            ...(reqData.order !== undefined ? { order: reqData.order } : {}),
        };

        return { filter, options };
    }

    async recordAudit(input: TAuditLogRecordInput, options: IAuditLogRecordOptions = {}): Promise<IAuditLogAttributes | null> {
        try {
            const beforeData = toSnapshotObject(input.beforeData);
            const afterData = toSnapshotObject(input.afterData);
            const changedFields = input.changedFields ?? computeChangedFields(beforeData, afterData);

            return await this.create(
                {
                    ownerUserId: input.ownerUserId,
                    actorUserId: input.actorUserId,
                    entityType: input.entityType,
                    entityId: input.entityId,
                    action: input.action,
                    farmId: normalizeOptionalString(input.farmId) ?? null,
                    farmYearId: normalizeOptionalString(input.farmYearId) ?? null,
                    summary: normalizeOptionalString(input.summary) ?? null,
                    beforeData,
                    afterData,
                    changedFields,
                    ipAddress: normalizeOptionalString(input.ipAddress) ?? null,
                    userAgent: normalizeOptionalString(input.userAgent) ?? null,
                },
                {
                    userId: input.actorUserId,
                    session: options.session,
                },
            );
        } catch (error) {
            if (options.strict) {
                throw error;
            }
            logger.warn(`Audit log write skipped for ${input.entityType}:${input.entityId}`, error);
            return null;
        }
    }

    async getAuditLogById(id: string, requesterUserId: string, isAdmin: boolean): Promise<IAuditLogAttributes> {
        const record = await this.findById(id);
        if (!record) {
            throw new ApiError(HTTP_STATUS.NOT_FOUND, AUDIT_LOG_ERROR_MESSAGES.NOT_FOUND);
        }

        if (!isAdmin && record.ownerUserId !== requesterUserId && record.actorUserId !== requesterUserId) {
            throw new ApiError(HTTP_STATUS.FORBIDDEN, AUDIT_LOG_ERROR_MESSAGES.FORBIDDEN);
        }

        return record;
    }
}
