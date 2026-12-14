import type { FilterQuery } from "mongoose";
import { delay, inject, injectable } from "tsyringe";
import { COMMON_STATUS, CONTACT_TYPE, HTTP_STATUS, LEASE_INSTALLMENT_STATUS, META_APPROVAL_STATUS, META_MEMBER_TYPE, META_RECORD_TYPE } from "../../constants/app";
import { ERROR_MESSAGES, USER_FARM_META_ERROR_MESSAGES } from "../../constants/errorMessages";
import { ApiError } from "../../helpers/apiError";
import { runPairedTransaction } from "../../helpers/pairedTransaction";
import { normalizeOptionalString, normalizeToArray } from "../../helpers/utils";
import type { ILeaseDetailsSubDoc, IUserFarmMetaAttributes } from "../../interfaces";
import { type IUserFarmMetaDocument, UserFarmMetaModel } from "../../models/mongodb/userFarmMetaModel";
import type {
    TUserFarmMetaContextQuery,
    TUserFarmMetaCreatePayload,
    TUserFarmMetaFilterReqData,
    TUserFarmMetaStatusUpdatePayload,
    TUserFarmMetaTransferPayload,
    TUserFarmMetaUpdatePayload,
} from "../../types";
import type { ICacheService } from "../Contracts/ICacheService";
import type { IContactService } from "../Contracts/IContactService";
import type { IFarmService } from "../Contracts/IFarmService";
import type { IFarmYearService } from "../Contracts/IFarmYearService";
import type { IMongooseFindOptions } from "../Contracts/IMongooseCommonService";
import type { IUserFarmMetaContextResult, IUserFarmMetaService, IUserFarmMetaTransferResult } from "../Contracts/IUserFarmMetaService";
import type { IUserService } from "../Contracts/IUserService";
import { CacheService } from "./cacheService";
import { ContactService } from "./contactService";
import { FarmService } from "./farmService";
import { FarmYearService } from "./farmYearService";
import { MongooseCommonService } from "./mongooseCommonService";
import { UserService } from "./userService";

const MEMBER_TYPE_CONTACT_MAP: Record<META_MEMBER_TYPE, CONTACT_TYPE> = {
    [META_MEMBER_TYPE.OWNER]: CONTACT_TYPE.PARTNER,
    [META_MEMBER_TYPE.PARTNER]: CONTACT_TYPE.PARTNER,
    [META_MEMBER_TYPE.LANDOWNER]: CONTACT_TYPE.LANDOWNER,
    [META_MEMBER_TYPE.MANAGER]: CONTACT_TYPE.WORKER,
};

@injectable()
export class UserFarmMetaService extends MongooseCommonService<IUserFarmMetaAttributes> implements IUserFarmMetaService {
    constructor(
        @inject(delay(() => FarmService))
        private farmService: IFarmService,
        @inject(delay(() => FarmYearService))
        private farmYearService: IFarmYearService,
        @inject(delay(() => ContactService))
        private contactService: IContactService,
        @inject(delay(() => UserService))
        private userService: IUserService,
        @inject(delay(() => CacheService))
        private cacheService: ICacheService,
    ) {
        super(UserFarmMetaModel as unknown as import("mongoose").Model<IUserFarmMetaAttributes>);
    }

    private buildContextCacheKey(query: TUserFarmMetaContextQuery): string {
        const yearPart = normalizeOptionalString(query.farmYearId) ?? "all";
        const memberPart = normalizeOptionalString(query.contactId) ?? normalizeOptionalString(query.memberUserId) ?? "all";
        const memberTypePart = query.memberType ?? "all";
        const metaTypePart = query.metaType ?? "all";
        return `meta:${query.farmId}:${memberPart}:${yearPart}:${memberTypePart}:${metaTypePart}`;
    }

    private async invalidateFarmMetaCache(farmId: string): Promise<void> {
        await this.cacheService.delByPattern(`meta:${farmId}:*`);
    }

    private async generateNextMemberCode(farmId: string, memberType: META_MEMBER_TYPE): Promise<string> {
        const totalAcceptedForFarm = await this.count({ farmId, memberCode: { $nin: [null, ""] } });
        const prefixMap: Record<META_MEMBER_TYPE, string> = {
            [META_MEMBER_TYPE.OWNER]: "OW",
            [META_MEMBER_TYPE.PARTNER]: "PT",
            [META_MEMBER_TYPE.LANDOWNER]: "LO",
            [META_MEMBER_TYPE.MANAGER]: "MG",
        };
        const prefix = prefixMap[memberType] || "FM";
        const seq = String(totalAcceptedForFarm + 1).padStart(4, "0");
        return `${prefix}-${seq}`;
    }

    private sanitizeLeaseDetails(leaseDetails?: ILeaseDetailsSubDoc | null, resetInstallments = false): ILeaseDetailsSubDoc | null {
        if (!leaseDetails) {
            return null;
        }
        return {
            yearlyRent: Number(leaseDetails.yearlyRent ?? 0),
            startDate: leaseDetails.startDate ?? null,
            endDate: leaseDetails.endDate ?? null,
            installmentsCount: leaseDetails.installmentsCount ?? (leaseDetails.installments?.length || 1),
            installments: (leaseDetails.installments || []).map((item, idx) => ({
                installmentNo: item.installmentNo ?? idx + 1,
                dueDate: item.dueDate ?? null,
                amount: Number(item.amount ?? 0),
                paidAmount: resetInstallments ? 0 : Number(item.paidAmount ?? 0),
                status: resetInstallments ? LEASE_INSTALLMENT_STATUS.PENDING : (item.status ?? LEASE_INSTALLMENT_STATUS.PENDING),
                notes: item.notes ?? null,
            })),
            notes: leaseDetails.notes ?? null,
        };
    }

    getFilter(reqData: TUserFarmMetaFilterReqData): {
        filter: FilterQuery<IUserFarmMetaAttributes>;
        options: IMongooseFindOptions<IUserFarmMetaAttributes>;
    } {
        const filter: FilterQuery<IUserFarmMetaAttributes> = {};

        if (reqData.id !== undefined) {
            filter._id = { $in: normalizeToArray(reqData.id) };
        }
        if (reqData.ownerUserId !== undefined) {
            filter.ownerUserId = { $in: normalizeToArray(reqData.ownerUserId) };
        }
        if (reqData.farmId !== undefined) {
            filter.farmId = { $in: normalizeToArray(reqData.farmId) };
        }
        if (reqData.farmYearId !== undefined) {
            filter.farmYearId = { $in: normalizeToArray(reqData.farmYearId) };
        }
        if (reqData.contactId !== undefined) {
            filter.contactId = { $in: normalizeToArray(reqData.contactId) };
        }
        if (reqData.memberUserId !== undefined) {
            filter.memberUserId = { $in: normalizeToArray(reqData.memberUserId) };
        }
        if (reqData.roleCode !== undefined) {
            filter.roleCode = reqData.roleCode;
        }
        if (reqData.memberType !== undefined) {
            filter.memberType = { $in: normalizeToArray(reqData.memberType) };
        }
        if (reqData.metaType !== undefined) {
            filter.metaType = { $in: normalizeToArray(reqData.metaType) };
        }
        if (reqData.isSelfMeta !== undefined) {
            filter.isSelfMeta = Boolean(reqData.isSelfMeta);
        }
        if (reqData.memberCode !== undefined) {
            filter.memberCode = { $in: normalizeToArray(reqData.memberCode) };
        }
        if (reqData.status !== undefined) {
            filter.status = { $in: normalizeToArray(reqData.status) };
        }
        if (reqData.isActive !== undefined) {
            filter.isActive = { $in: normalizeToArray(reqData.isActive) };
        }

        if (typeof reqData.search === "string" && reqData.search.trim().length > 0) {
            const regex = new RegExp(reqData.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
            filter.$or = [{ memberCode: regex }, { roleCode: regex }, { "leaseDetails.notes": regex }, { "documents.title": regex }];
        }

        const options: IMongooseFindOptions<IUserFarmMetaAttributes> = {
            ...(reqData.page !== undefined ? { page: Number(reqData.page) } : {}),
            ...(reqData.limit !== undefined ? { limit: Number(reqData.limit) } : {}),
            ...(reqData.sort !== undefined ? { sort: reqData.sort } : {}),
            ...(reqData.order !== undefined ? { order: reqData.order } : {}),
        };

        return { filter, options };
    }

    async createMeta(payload: TUserFarmMetaCreatePayload, actorUserId: string, isAdmin: boolean): Promise<IUserFarmMetaAttributes> {
        const targetOwnerUserId = isAdmin && payload.ownerUserId ? payload.ownerUserId : actorUserId;
        if (!targetOwnerUserId) {
            throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
        }

        const farm = await this.farmService.findByPk(payload.farmId);
        if (!farm || farm.userId !== targetOwnerUserId) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_FARM_META_ERROR_MESSAGES.INVALID_FARM);
        }

        const cleanFarmYearId = normalizeOptionalString(payload.farmYearId) ?? null;
        if (cleanFarmYearId) {
            const farmYear = await this.farmYearService.findByPk(cleanFarmYearId);
            if (!farmYear || farmYear.userId !== targetOwnerUserId) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_FARM_META_ERROR_MESSAGES.INVALID_FARM_YEAR);
            }
        }

        const cleanMemberUserId = normalizeOptionalString(payload.memberUserId) ?? null;
        if (cleanMemberUserId) {
            const memberUser = await this.userService.findByPk(cleanMemberUserId);
            if (!memberUser) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_FARM_META_ERROR_MESSAGES.INVALID_MEMBER_USER);
            }
        }

        const memberType = payload.memberType ?? META_MEMBER_TYPE.PARTNER;
        const metaType = payload.isSelfMeta ? META_RECORD_TYPE.SELF_DEFAULT : (payload.metaType ?? META_RECORD_TYPE.MEMBERSHIP);
        const isSelfMeta = Boolean(payload.isSelfMeta) || metaType === META_RECORD_TYPE.SELF_DEFAULT;
        const status = payload.status ?? META_APPROVAL_STATUS.ACCEPTED;

        const created = await runPairedTransaction(async ({ sqlTransaction, mongoSession, registerMongoCompensator }) => {
            let resolvedContactId: string | null = null;
            let resolvedMemberUserId: string | null = cleanMemberUserId;

            if (!isSelfMeta) {
                const cleanContactId = normalizeOptionalString(payload.contactId);
                const cleanContactName = normalizeOptionalString(payload.contactName);
                const cleanContactPhone = normalizeOptionalString(payload.contactPhone);

                if (cleanContactId || cleanContactName || cleanContactPhone) {
                    const contact = await this.contactService.resolveOrCreateContact({
                        userId: targetOwnerUserId,
                        contactId: cleanContactId,
                        name: cleanContactName,
                        phone: cleanContactPhone,
                        countryCode: payload.contactCountryCode,
                        contactType: payload.contactType ?? MEMBER_TYPE_CONTACT_MAP[memberType],
                        village: payload.contactVillage,
                        actorUserId,
                        transaction: sqlTransaction,
                    });
                    resolvedContactId = contact.id;
                    resolvedMemberUserId = resolvedMemberUserId ?? contact.linkedUserId ?? null;
                } else if (memberType === META_MEMBER_TYPE.OWNER) {
                    const selfContact = await this.contactService.getOrCreateSelfContact(targetOwnerUserId, {
                        actorUserId,
                        transaction: sqlTransaction,
                    });
                    resolvedContactId = selfContact.id;
                    resolvedMemberUserId = resolvedMemberUserId ?? targetOwnerUserId;
                } else {
                    throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_FARM_META_ERROR_MESSAGES.CONTACT_OR_SELF_REQUIRED);
                }
            }

            const duplicateFilter: FilterQuery<IUserFarmMetaAttributes> = {
                farmId: payload.farmId,
                farmYearId: cleanFarmYearId,
                contactId: resolvedContactId,
                memberType,
                metaType,
                status: { $in: [META_APPROVAL_STATUS.PENDING, META_APPROVAL_STATUS.ACCEPTED] },
            };

            const existingActive = await this.findOne(duplicateFilter, mongoSession ? { session: mongoSession } : {});
            if (existingActive) {
                throw new ApiError(HTTP_STATUS.CONFLICT, USER_FARM_META_ERROR_MESSAGES.DUPLICATE_ACTIVE);
            }

            const memberCode = status === META_APPROVAL_STATUS.ACCEPTED ? await this.generateNextMemberCode(payload.farmId, memberType) : null;
            const joiningDate =
                status === META_APPROVAL_STATUS.ACCEPTED ? (payload.joiningDate ? new Date(payload.joiningDate) : new Date()) : payload.joiningDate ? new Date(payload.joiningDate) : null;
            const isActive =
                status === META_APPROVAL_STATUS.ACCEPTED ? (payload.isActive ?? COMMON_STATUS.ACTIVE) : status === META_APPROVAL_STATUS.PENDING ? COMMON_STATUS.PENDING : COMMON_STATUS.INACTIVE;

            const newMeta = await this.create(
                {
                    ownerUserId: targetOwnerUserId,
                    farmId: payload.farmId,
                    farmYearId: cleanFarmYearId,
                    contactId: resolvedContactId,
                    memberUserId: resolvedMemberUserId,
                    roleCode: normalizeOptionalString(payload.roleCode) ?? null,
                    memberType,
                    metaType,
                    isSelfMeta,
                    memberCode,
                    status,
                    isActive,
                    expenseSharePct: Number(payload.expenseSharePct ?? 0),
                    incomeSharePct: Number(payload.incomeSharePct ?? 0),
                    joiningDate,
                    endDate: payload.endDate ? new Date(payload.endDate) : null,
                    rejectedDate: status === META_APPROVAL_STATUS.REJECTED ? new Date() : null,
                    leaseDetails: this.sanitizeLeaseDetails(payload.leaseDetails),
                    documents: payload.documents ?? [],
                    additionalField: payload.additionalField ?? {},
                },
                {
                    userId: actorUserId,
                    session: mongoSession,
                },
            );

            registerMongoCompensator(async () => {
                await this.hardDelete({ _id: newMeta.id });
            });

            return newMeta;
        });

        await this.invalidateFarmMetaCache(payload.farmId);
        return created;
    }

    async getByUserAndFarm(query: TUserFarmMetaContextQuery, requesterUserId: string, isAdmin: boolean): Promise<IUserFarmMetaContextResult> {
        const farm = await this.farmService.findByPk(query.farmId);
        if (!farm) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_FARM_META_ERROR_MESSAGES.INVALID_FARM);
        }

        const cleanContactId = normalizeOptionalString(query.contactId) ?? null;
        const cleanMemberUserId = normalizeOptionalString(query.memberUserId) ?? null;
        const isOwner = farm.userId === requesterUserId;

        if (!isAdmin && !isOwner) {
            if (!cleanMemberUserId || cleanMemberUserId !== requesterUserId) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, USER_FARM_META_ERROR_MESSAGES.FORBIDDEN);
            }
        }

        const cacheKey = this.buildContextCacheKey(query);
        const cached = await this.cacheService.get<IUserFarmMetaAttributes[]>(cacheKey);
        if (cached) {
            return { fromCache: true, records: cached };
        }

        const filter: FilterQuery<IUserFarmMetaAttributes> = {
            farmId: query.farmId,
            status: { $in: [META_APPROVAL_STATUS.ACCEPTED, META_APPROVAL_STATUS.PENDING] },
        };
        if (query.farmYearId) {
            filter.farmYearId = query.farmYearId;
        }
        if (cleanContactId) {
            filter.contactId = cleanContactId;
        }
        if (cleanMemberUserId) {
            filter.memberUserId = cleanMemberUserId;
        }
        if (query.memberType) {
            filter.memberType = query.memberType;
        }
        if (query.metaType) {
            filter.metaType = query.metaType;
        }

        const records = await this.findAll(filter, { sort: { createdAt: -1 } });
        await this.cacheService.set(cacheKey, records);

        return { fromCache: false, records };
    }

    async getMetaById(id: string, requesterUserId: string, isAdmin: boolean): Promise<IUserFarmMetaAttributes> {
        const record = await this.findById(id);
        if (!record) {
            throw new ApiError(HTTP_STATUS.NOT_FOUND, USER_FARM_META_ERROR_MESSAGES.NOT_FOUND);
        }

        if (!isAdmin && record.ownerUserId !== requesterUserId && record.memberUserId !== requesterUserId) {
            throw new ApiError(HTTP_STATUS.FORBIDDEN, USER_FARM_META_ERROR_MESSAGES.FORBIDDEN);
        }

        return record;
    }

    async updateMeta(id: string, updateData: TUserFarmMetaUpdatePayload, requesterUserId: string, isAdmin: boolean): Promise<IUserFarmMetaAttributes | null> {
        const existing = await this.findById(id);
        if (!existing) {
            throw new ApiError(HTTP_STATUS.NOT_FOUND, USER_FARM_META_ERROR_MESSAGES.NOT_FOUND);
        }
        if (!isAdmin && existing.ownerUserId !== requesterUserId) {
            throw new ApiError(HTTP_STATUS.FORBIDDEN, USER_FARM_META_ERROR_MESSAGES.FORBIDDEN);
        }

        if (updateData.farmYearId) {
            const farmYear = await this.farmYearService.findByPk(updateData.farmYearId);
            if (!farmYear || farmYear.userId !== existing.ownerUserId) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_FARM_META_ERROR_MESSAGES.INVALID_FARM_YEAR);
            }
        }

        if (updateData.contactId) {
            const contact = await this.contactService.findByPk(updateData.contactId);
            if (!contact || contact.userId !== existing.ownerUserId) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_FARM_META_ERROR_MESSAGES.INVALID_CONTACT);
            }
        }

        if (updateData.memberUserId) {
            const memberUser = await this.userService.findByPk(updateData.memberUserId);
            if (!memberUser) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_FARM_META_ERROR_MESSAGES.INVALID_MEMBER_USER);
            }
        }

        const sanitizedUpdate: Record<string, unknown> = {
            ...updateData,
            ...(updateData.roleCode !== undefined ? { roleCode: normalizeOptionalString(updateData.roleCode) ?? null } : {}),
            ...(updateData.leaseDetails !== undefined ? { leaseDetails: this.sanitizeLeaseDetails(updateData.leaseDetails) } : {}),
        };

        const updated = await this.update({ _id: id }, { $set: sanitizedUpdate }, { userId: requesterUserId });
        await this.invalidateFarmMetaCache(existing.farmId);
        return updated;
    }

    async updateMetaStatus(payload: TUserFarmMetaStatusUpdatePayload, requesterUserId: string, isAdmin: boolean): Promise<IUserFarmMetaAttributes | null> {
        const existing = await this.findById(payload.id);
        if (!existing) {
            throw new ApiError(HTTP_STATUS.NOT_FOUND, USER_FARM_META_ERROR_MESSAGES.NOT_FOUND);
        }

        const isOwner = existing.ownerUserId === requesterUserId;
        const isInvitedMemberResponse =
            existing.memberUserId === requesterUserId &&
            existing.status === META_APPROVAL_STATUS.PENDING &&
            (payload.status === META_APPROVAL_STATUS.ACCEPTED || payload.status === META_APPROVAL_STATUS.REJECTED);

        if (!isAdmin && !isOwner && !isInvitedMemberResponse) {
            throw new ApiError(HTTP_STATUS.FORBIDDEN, USER_FARM_META_ERROR_MESSAGES.FORBIDDEN);
        }

        const statusPatch: Record<string, unknown> = {
            status: payload.status,
        };

        if (payload.status === META_APPROVAL_STATUS.ACCEPTED) {
            statusPatch.memberCode = existing.memberCode ?? (await this.generateNextMemberCode(existing.farmId, existing.memberType));
            statusPatch.joiningDate = payload.joiningDate ? new Date(payload.joiningDate) : (existing.joiningDate ?? new Date());
            statusPatch.isActive = payload.isActive ?? COMMON_STATUS.ACTIVE;
            statusPatch.rejectedDate = null;
            statusPatch.endDate = null;
        } else if (payload.status === META_APPROVAL_STATUS.REJECTED) {
            statusPatch.rejectedDate = payload.rejectedDate ? new Date(payload.rejectedDate) : new Date();
            statusPatch.isActive = payload.isActive ?? COMMON_STATUS.INACTIVE;
        } else if (payload.status === META_APPROVAL_STATUS.LEFT || payload.status === META_APPROVAL_STATUS.SUSPENDED) {
            statusPatch.endDate = payload.endDate ? new Date(payload.endDate) : new Date();
            statusPatch.isActive = payload.isActive ?? COMMON_STATUS.INACTIVE;
        } else if (payload.status === META_APPROVAL_STATUS.PENDING) {
            statusPatch.isActive = payload.isActive ?? COMMON_STATUS.PENDING;
        }

        const updated = await this.update({ _id: payload.id }, { $set: statusPatch }, { userId: requesterUserId });
        await this.invalidateFarmMetaCache(existing.farmId);
        return updated;
    }

    async transferMetaToFarmYear(payload: TUserFarmMetaTransferPayload, ownerUserId: string, actorUserId: string, isAdmin: boolean): Promise<IUserFarmMetaTransferResult> {
        const targetFarmId = payload.targetFarmId ?? payload.sourceFarmId;
        const sourceYear = normalizeOptionalString(payload.sourceFarmYearId) ?? null;

        if (targetFarmId === payload.sourceFarmId && sourceYear === payload.targetFarmYearId) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_FARM_META_ERROR_MESSAGES.INVALID_TRANSFER_TARGET);
        }

        const sourceFarm = await this.farmService.findByPk(payload.sourceFarmId);
        if (!sourceFarm || (!isAdmin && sourceFarm.userId !== ownerUserId)) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_FARM_META_ERROR_MESSAGES.INVALID_FARM);
        }

        const effectiveOwnerId = sourceFarm.userId;
        const targetFarm = targetFarmId === payload.sourceFarmId ? sourceFarm : await this.farmService.findByPk(targetFarmId);
        if (!targetFarm || targetFarm.userId !== effectiveOwnerId) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_FARM_META_ERROR_MESSAGES.INVALID_FARM);
        }

        const targetFarmYear = await this.farmYearService.findByPk(payload.targetFarmYearId);
        if (!targetFarmYear || targetFarmYear.userId !== effectiveOwnerId) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_FARM_META_ERROR_MESSAGES.INVALID_FARM_YEAR);
        }

        const result = await runPairedTransaction(async ({ mongoSession, registerMongoCompensator }) => {
            const sourceFilter: FilterQuery<IUserFarmMetaAttributes> = {
                farmId: payload.sourceFarmId,
                status: META_APPROVAL_STATUS.ACCEPTED,
                ...(sourceYear ? { farmYearId: sourceYear } : {}),
                ...(payload.metaIds?.length ? { _id: { $in: payload.metaIds } } : {}),
            };

            const sourceRecords = await this.findAll(sourceFilter, mongoSession ? { session: mongoSession } : {});
            if (sourceRecords.length === 0) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, USER_FARM_META_ERROR_MESSAGES.NOTHING_TO_TRANSFER);
            }

            const targetStatus = payload.targetStatus ?? META_APPROVAL_STATUS.ACCEPTED;
            const markOldLeft = payload.markOldLeft !== false;
            const resetLease = payload.resetLeaseInstallments !== false;

            const createdRecords: IUserFarmMetaAttributes[] = [];
            let skippedCount = 0;

            for (const sourceDoc of sourceRecords) {
                const sourceId = sourceDoc.id ?? String((sourceDoc as unknown as { _id?: unknown })._id ?? "");
                const existingInTarget = await this.findOne(
                    {
                        farmId: targetFarmId,
                        farmYearId: payload.targetFarmYearId,
                        contactId: sourceDoc.contactId ?? null,
                        memberType: sourceDoc.memberType,
                        metaType: sourceDoc.metaType,
                        status: { $in: [META_APPROVAL_STATUS.PENDING, META_APPROVAL_STATUS.ACCEPTED] },
                    },
                    mongoSession ? { session: mongoSession } : {},
                );

                if (existingInTarget) {
                    skippedCount++;
                    continue;
                }

                if (markOldLeft) {
                    await UserFarmMetaModel.updateOne(
                        { _id: sourceId },
                        {
                            $set: {
                                status: META_APPROVAL_STATUS.LEFT,
                                isActive: COMMON_STATUS.INACTIVE,
                                endDate: new Date(),
                            },
                        },
                        {
                            ...(mongoSession ? { session: mongoSession } : {}),
                            userId: actorUserId,
                        } as Record<string, unknown>,
                    ).exec();

                    registerMongoCompensator(async () => {
                        await UserFarmMetaModel.updateOne(
                            { _id: sourceId },
                            {
                                $set: {
                                    status: sourceDoc.status,
                                    isActive: sourceDoc.isActive,
                                    endDate: sourceDoc.endDate ?? null,
                                },
                            },
                        ).exec();
                    });
                }

                const newMemberCode = targetStatus === META_APPROVAL_STATUS.ACCEPTED ? await this.generateNextMemberCode(targetFarmId, sourceDoc.memberType) : null;
                const cloned = await this.create(
                    {
                        ownerUserId: effectiveOwnerId,
                        farmId: targetFarmId,
                        farmYearId: payload.targetFarmYearId,
                        contactId: sourceDoc.contactId ?? null,
                        memberUserId: sourceDoc.memberUserId ?? null,
                        roleCode: sourceDoc.roleCode ?? null,
                        memberType: sourceDoc.memberType,
                        metaType: sourceDoc.metaType,
                        isSelfMeta: sourceDoc.isSelfMeta,
                        memberCode: newMemberCode,
                        status: targetStatus,
                        isActive: targetStatus === META_APPROVAL_STATUS.ACCEPTED ? COMMON_STATUS.ACTIVE : COMMON_STATUS.PENDING,
                        expenseSharePct: sourceDoc.expenseSharePct,
                        incomeSharePct: sourceDoc.incomeSharePct,
                        joiningDate: targetStatus === META_APPROVAL_STATUS.ACCEPTED ? new Date() : null,
                        transferredFromMetaId: sourceId,
                        leaseDetails: this.sanitizeLeaseDetails(sourceDoc.leaseDetails, resetLease),
                        documents: sourceDoc.documents ?? [],
                        additionalField: sourceDoc.additionalField ?? {},
                    },
                    {
                        userId: actorUserId,
                        session: mongoSession,
                    },
                );

                registerMongoCompensator(async () => {
                    await this.hardDelete({ _id: cloned.id });
                });

                createdRecords.push(cloned);
            }

            return {
                transferredCount: createdRecords.length,
                skippedCount,
                createdRecords,
            };
        });

        await this.invalidateFarmMetaCache(payload.sourceFarmId);
        if (targetFarmId !== payload.sourceFarmId) {
            await this.invalidateFarmMetaCache(targetFarmId);
        }

        return result;
    }

    async softDeleteMeta(id: string, requesterUserId: string, isAdmin: boolean): Promise<{ deletedCount: number }> {
        const existing = await this.findById(id);
        if (!existing) {
            throw new ApiError(HTTP_STATUS.NOT_FOUND, USER_FARM_META_ERROR_MESSAGES.NOT_FOUND);
        }
        if (!isAdmin && existing.ownerUserId !== requesterUserId) {
            throw new ApiError(HTTP_STATUS.FORBIDDEN, USER_FARM_META_ERROR_MESSAGES.FORBIDDEN);
        }

        const deleted = await this.delete({ _id: id }, { userId: requesterUserId });
        await this.invalidateFarmMetaCache(existing.farmId);
        return deleted;
    }
}

export type TUserFarmMetaModel = typeof UserFarmMetaModel;
export type TUserFarmMetaDocument = IUserFarmMetaDocument;
