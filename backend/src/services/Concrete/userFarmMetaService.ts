import type { FilterQuery } from "mongoose";
import { Op } from "sequelize";
import { delay, inject, injectable } from "tsyringe";
import { COMMON_STATUS, CONTACT_TYPE, EXPENSE_CATEGORY, HTTP_STATUS, LEASE_INSTALLMENT_STATUS, META_APPROVAL_STATUS, META_MEMBER_TYPE, META_RECORD_TYPE } from "../../constants/app";
import { ERROR_MESSAGES, USER_FARM_META_ERROR_MESSAGES } from "../../constants/errorMessages";
import { ApiError } from "../../helpers/apiError";
import { runPairedTransaction } from "../../helpers/pairedTransaction";
import { normalizeOptionalString, normalizeToArray } from "../../helpers/utils";
import type { ILeaseDetailsSubDoc, IUserFarmMetaAttributes } from "../../interfaces";
import { type IUserFarmMetaDocument, UserFarmMetaModel } from "../../models/mongodb/userFarmMetaModel";
import { Crop } from "../../models/psql/cropModel";
import type {
    TUserFarmMetaCarryForwardPayload,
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
import type { IUserFarmMetaCarryForwardResult, IUserFarmMetaContextResult, IUserFarmMetaService, IUserFarmMetaTransferResult } from "../Contracts/IUserFarmMetaService";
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
    [META_MEMBER_TYPE.TENANT]: CONTACT_TYPE.TENANT,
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
            [META_MEMBER_TYPE.TENANT]: "TNT",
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

    private sanitizeCategoryExpenseShares(raw?: Record<string, number> | null): Record<string, number> {
        if (!raw || typeof raw !== "object") {
            return {};
        }
        const validKeys = new Set<string>(Object.values(EXPENSE_CATEGORY));
        const cleaned: Record<string, number> = {};
        for (const [key, value] of Object.entries(raw)) {
            if (!validKeys.has(key)) {
                continue;
            }
            const num = Number(value);
            if (!Number.isNaN(num) && num >= 0 && num <= 100) {
                cleaned[key] = Number(num.toFixed(2));
            }
        }
        return cleaned;
    }

    private async validateAreaAndCropsScope(params: {
        ownerUserId: string;
        farmId: string;
        farmAreaValue: number;
        farmYearId: string | null;
        allocatedAreaValue?: number | null;
        cropIds?: string[];
    }): Promise<{ allocatedAreaValue: number | null; cropIds: string[] }> {
        const { ownerUserId, farmId, farmAreaValue, farmYearId, allocatedAreaValue, cropIds } = params;

        let cleanArea: number | null = null;
        if (allocatedAreaValue !== undefined && allocatedAreaValue !== null) {
            const numericArea = Number(allocatedAreaValue);
            if (!Number.isFinite(numericArea) || numericArea <= 0 || numericArea > farmAreaValue) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_FARM_META_ERROR_MESSAGES.INVALID_AREA_ALLOCATION);
            }
            cleanArea = Number(numericArea.toFixed(2));
        }

        const cleanCropIds = Array.from(new Set((cropIds ?? []).map((id) => String(id).trim()).filter(Boolean)));
        if (cleanCropIds.length > 0) {
            const validCrops = await Crop.findAll({
                where: {
                    id: { [Op.in]: cleanCropIds },
                    userId: ownerUserId,
                    farmId,
                    ...(farmYearId ? { farmYearId } : {}),
                    deletedAt: null,
                },
                attributes: ["id"],
            });
            if (validCrops.length !== cleanCropIds.length) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_FARM_META_ERROR_MESSAGES.INVALID_CROP);
            }
        }

        return { allocatedAreaValue: cleanArea, cropIds: cleanCropIds };
    }

    private async validatePartnerShareTotalsWithinLimit(params: {
        ownerUserId: string;
        farmId: string;
        farmAreaValue: number;
        farmYearId: string | null;
        incomingMemberType: META_MEMBER_TYPE;
        incomingMetaType: META_RECORD_TYPE;
        incomingExpenseSharePct: number;
        incomingIncomeSharePct: number;
        incomingCategoryExpenseShares?: Record<string, number>;
        incomingAllocatedAreaValue: number | null;
        incomingCropIds: string[];
        excludeMetaId?: string;
    }): Promise<void> {
        const {
            ownerUserId,
            farmId,
            farmAreaValue,
            farmYearId,
            incomingMemberType,
            incomingMetaType,
            incomingExpenseSharePct,
            incomingIncomeSharePct,
            incomingCategoryExpenseShares,
            incomingAllocatedAreaValue,
            incomingCropIds,
            excludeMetaId,
        } = params;

        const activeAccepted = await this.findAll({
            ownerUserId,
            farmId,
            farmYearId,
            status: META_APPROVAL_STATUS.ACCEPTED,
        });

        const existingOthers = activeAccepted.filter((m) => {
            const mId = m.id ?? String((m as unknown as { _id?: unknown })._id ?? "");
            return !excludeMetaId || mId !== excludeMetaId;
        });

        const safeFarmArea = farmAreaValue > 0 ? farmAreaValue : 1;
        const maxAreaBp = Math.round(safeFarmArea * 100);
        const existingTenantAreaBp = existingOthers.filter((m) => m.memberType === META_MEMBER_TYPE.TENANT).reduce((sum, m) => sum + Math.round(Number(m.allocatedAreaValue ?? safeFarmArea) * 100), 0);
        const incomingTenantAreaBp = incomingMemberType === META_MEMBER_TYPE.TENANT ? Math.round(Number(incomingAllocatedAreaValue ?? safeFarmArea) * 100) : 0;

        if (existingTenantAreaBp + incomingTenantAreaBp > maxAreaBp) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_FARM_META_ERROR_MESSAGES.AREA_EXCEEDS_FARM_TOTAL);
        }

        if (incomingMetaType !== META_RECORD_TYPE.MEMBERSHIP || incomingMemberType === META_MEMBER_TYPE.OWNER) {
            return;
        }

        const existingPartners = existingOthers.filter((m) => m.metaType === META_RECORD_TYPE.MEMBERSHIP && m.memberType !== META_MEMBER_TYPE.OWNER && !m.isSelfMeta);

        const getEffectiveRatio = (allocatedArea?: number | null): number => {
            if (!allocatedArea || safeFarmArea <= 0) return 1;
            return Math.min(1, Number(allocatedArea) / safeFarmArea);
        };

        const incomingRatio = getEffectiveRatio(incomingAllocatedAreaValue);
        const totalExpenseBp =
            existingPartners.reduce((acc, m) => acc + Math.round(Number(m.expenseSharePct ?? 0) * getEffectiveRatio(m.allocatedAreaValue) * 100), 0) +
            Math.round(incomingExpenseSharePct * incomingRatio * 100);
        const totalIncomeBp =
            existingPartners.reduce((acc, m) => acc + Math.round(Number(m.incomeSharePct ?? 0) * getEffectiveRatio(m.allocatedAreaValue) * 100), 0) +
            Math.round(incomingIncomeSharePct * incomingRatio * 100);

        if (totalExpenseBp > 10000 || totalIncomeBp > 10000) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_FARM_META_ERROR_MESSAGES.SHARE_TOTAL_EXCEEDS_100);
        }

        const catTotalsBp = new Map<string, number>();
        for (const m of existingPartners) {
            const ratio = getEffectiveRatio(m.allocatedAreaValue);
            for (const [k, v] of Object.entries(m.categoryExpenseShares || {})) {
                catTotalsBp.set(k, (catTotalsBp.get(k) ?? 0) + Math.round(Number(v ?? 0) * ratio * 100));
            }
        }
        for (const [k, v] of Object.entries(incomingCategoryExpenseShares || {})) {
            catTotalsBp.set(k, (catTotalsBp.get(k) ?? 0) + Math.round(Number(v ?? 0) * incomingRatio * 100));
        }

        for (const [catKey, catBp] of catTotalsBp.entries()) {
            if (catBp > 10000) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, `${USER_FARM_META_ERROR_MESSAGES.SHARE_TOTAL_EXCEEDS_100} (${catKey})`);
            }
        }

        if (incomingCropIds.length > 0) {
            for (const cropId of incomingCropIds) {
                const sameCropPartners = existingPartners.filter((m) => {
                    const mCrops = m.cropIds ?? [];
                    return mCrops.includes(cropId) || (mCrops.length === 0 && !m.allocatedAreaValue);
                });
                const cropExpBp = sameCropPartners.reduce((sum, m) => sum + Math.round(Number(m.expenseSharePct ?? 0) * 100), 0) + Math.round(incomingExpenseSharePct * 100);
                const cropIncBp = sameCropPartners.reduce((sum, m) => sum + Math.round(Number(m.incomeSharePct ?? 0) * 100), 0) + Math.round(incomingIncomeSharePct * 100);
                if (cropExpBp > 10000 || cropIncBp > 10000) {
                    throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_FARM_META_ERROR_MESSAGES.SHARE_TOTAL_EXCEEDS_100);
                }
            }
        }
    }

    private async syncOwnerShareMeta(params: { ownerUserId: string; farmId: string; farmYearId: string | null; actorUserId: string; forceSync?: boolean }): Promise<void> {
        const { ownerUserId, farmId, farmYearId, actorUserId, forceSync = false } = params;

        const [activeMembers, farm] = await Promise.all([
            this.findAll({
                ownerUserId,
                farmId,
                farmYearId,
                metaType: META_RECORD_TYPE.MEMBERSHIP,
                status: META_APPROVAL_STATUS.ACCEPTED,
            }),
            this.farmService.findByPk(farmId),
        ]);

        const farmArea = Number(farm?.areaValue ?? 0);
        const getEffectiveRatio = (allocatedArea?: number | null): number => {
            if (!allocatedArea || farmArea <= 0) return 1;
            return Math.min(1, Number(allocatedArea) / farmArea);
        };

        const existingOwnerMeta = activeMembers.find((m) => m.memberType === META_MEMBER_TYPE.OWNER && !m.isSelfMeta);
        if (!forceSync && !existingOwnerMeta) {
            return;
        }

        const partnerMembers = activeMembers.filter((m) => m.memberType !== META_MEMBER_TYPE.OWNER && !m.isSelfMeta);

        if (partnerMembers.length === 0) {
            if (existingOwnerMeta) {
                const ownerMetaId = existingOwnerMeta.id ?? String((existingOwnerMeta as unknown as { _id?: unknown })._id ?? "");
                await this.update(
                    { _id: ownerMetaId },
                    {
                        $set: {
                            status: META_APPROVAL_STATUS.LEFT,
                            isActive: COMMON_STATUS.INACTIVE,
                            endDate: new Date(),
                        },
                    },
                    { userId: actorUserId },
                );
            }
            return;
        }

        const sumPartnerExpense = partnerMembers.reduce((acc, m) => acc + Number(m.expenseSharePct ?? 0) * getEffectiveRatio(m.allocatedAreaValue), 0);
        const sumPartnerIncome = partnerMembers.reduce((acc, m) => acc + Number(m.incomeSharePct ?? 0) * getEffectiveRatio(m.allocatedAreaValue), 0);

        if (Math.round(sumPartnerExpense * 100) > 10000 || Math.round(sumPartnerIncome * 100) > 10000) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_FARM_META_ERROR_MESSAGES.SHARE_TOTAL_EXCEEDS_100);
        }

        const categorySums = new Map<string, number>();
        for (const m of partnerMembers) {
            const ratio = getEffectiveRatio(m.allocatedAreaValue);
            const catMap = m.categoryExpenseShares || {};
            for (const [catKey, catVal] of Object.entries(catMap)) {
                categorySums.set(catKey, (categorySums.get(catKey) ?? 0) + Number(catVal ?? 0) * ratio);
            }
        }

        const ownerCategoryShares: Record<string, number> = {};
        for (const [catKey, sumVal] of categorySums.entries()) {
            const boundedSum = Math.round(sumVal * 100);
            if (boundedSum > 10000) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, `${USER_FARM_META_ERROR_MESSAGES.SHARE_TOTAL_EXCEEDS_100} (${catKey})`);
            }
            ownerCategoryShares[catKey] = Number(((10000 - boundedSum) / 100).toFixed(2));
        }

        const ownerExpenseSharePct = Number(((10000 - Math.round(sumPartnerExpense * 100)) / 100).toFixed(2));
        const ownerIncomeSharePct = Number(((10000 - Math.round(sumPartnerIncome * 100)) / 100).toFixed(2));

        if (existingOwnerMeta) {
            const ownerMetaId = existingOwnerMeta.id ?? String((existingOwnerMeta as unknown as { _id?: unknown })._id ?? "");
            await this.update(
                { _id: ownerMetaId },
                {
                    $set: {
                        expenseSharePct: ownerExpenseSharePct,
                        incomeSharePct: ownerIncomeSharePct,
                        categoryExpenseShares: ownerCategoryShares,
                    },
                },
                { userId: actorUserId },
            );
            return;
        }

        const selfContact = await this.contactService.getOrCreateSelfContact(ownerUserId, { actorUserId });
        const existingInactiveOwner = await this.findOne({
            ownerUserId,
            farmId,
            farmYearId,
            contactId: selfContact.id,
            memberType: META_MEMBER_TYPE.OWNER,
            metaType: META_RECORD_TYPE.MEMBERSHIP,
        });

        if (existingInactiveOwner) {
            const inactiveId = existingInactiveOwner.id ?? String((existingInactiveOwner as unknown as { _id?: unknown })._id ?? "");
            await this.update(
                { _id: inactiveId },
                {
                    $set: {
                        status: META_APPROVAL_STATUS.ACCEPTED,
                        isActive: COMMON_STATUS.ACTIVE,
                        endDate: null,
                        expenseSharePct: ownerExpenseSharePct,
                        incomeSharePct: ownerIncomeSharePct,
                        categoryExpenseShares: ownerCategoryShares,
                    },
                },
                { userId: actorUserId },
            );
            return;
        }

        const memberCode = await this.generateNextMemberCode(farmId, META_MEMBER_TYPE.OWNER);
        await this.create(
            {
                ownerUserId,
                farmId,
                farmYearId,
                contactId: selfContact.id,
                memberUserId: ownerUserId,
                memberType: META_MEMBER_TYPE.OWNER,
                metaType: META_RECORD_TYPE.MEMBERSHIP,
                isSelfMeta: false,
                memberCode,
                status: META_APPROVAL_STATUS.ACCEPTED,
                isActive: COMMON_STATUS.ACTIVE,
                expenseSharePct: ownerExpenseSharePct,
                incomeSharePct: ownerIncomeSharePct,
                categoryExpenseShares: ownerCategoryShares,
                joiningDate: new Date(),
                documents: [],
                additionalField: {},
            },
            { userId: actorUserId },
        );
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
        const sanitizedIncomingCategoryShares = this.sanitizeCategoryExpenseShares(payload.categoryExpenseShares);
        const { allocatedAreaValue: cleanAreaValue, cropIds: cleanCropIds } = await this.validateAreaAndCropsScope({
            ownerUserId: targetOwnerUserId,
            farmId: farm.id,
            farmAreaValue: Number(farm.areaValue ?? 0),
            farmYearId: cleanFarmYearId,
            allocatedAreaValue: payload.allocatedAreaValue,
            cropIds: payload.cropIds,
        });

        if (status === META_APPROVAL_STATUS.ACCEPTED) {
            await this.validatePartnerShareTotalsWithinLimit({
                ownerUserId: targetOwnerUserId,
                farmId: farm.id,
                farmAreaValue: Number(farm.areaValue ?? 0),
                farmYearId: cleanFarmYearId,
                incomingMemberType: memberType,
                incomingMetaType: metaType,
                incomingExpenseSharePct: Number(payload.expenseSharePct ?? 0),
                incomingIncomeSharePct: Number(payload.incomeSharePct ?? 0),
                incomingCategoryExpenseShares: sanitizedIncomingCategoryShares,
                incomingAllocatedAreaValue: cleanAreaValue,
                incomingCropIds: cleanCropIds,
            });
        }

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
                    categoryExpenseShares: sanitizedIncomingCategoryShares,
                    allocatedAreaValue: cleanAreaValue,
                    cropIds: cleanCropIds,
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

        if (metaType === META_RECORD_TYPE.MEMBERSHIP && memberType !== META_MEMBER_TYPE.OWNER) {
            await this.syncOwnerShareMeta({
                ownerUserId: targetOwnerUserId,
                farmId: payload.farmId,
                farmYearId: cleanFarmYearId,
                actorUserId,
                forceSync: Boolean(payload.autoSyncOwnerShare),
            });
        }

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

        const effectiveMemberType = updateData.memberType ?? existing.memberType;
        const effectiveMetaType = updateData.metaType ?? existing.metaType;
        const nextFarmYearId = updateData.farmYearId !== undefined ? updateData.farmYearId : (existing.farmYearId ?? null);
        const nextCategoryShares = updateData.categoryExpenseShares !== undefined ? this.sanitizeCategoryExpenseShares(updateData.categoryExpenseShares) : undefined;
        const farm = await this.farmService.findByPk(existing.farmId);
        const farmAreaValue = Number(farm?.areaValue ?? 0);

        const scopeCheck = await this.validateAreaAndCropsScope({
            ownerUserId: existing.ownerUserId,
            farmId: existing.farmId,
            farmAreaValue,
            farmYearId: nextFarmYearId,
            allocatedAreaValue: updateData.allocatedAreaValue !== undefined ? updateData.allocatedAreaValue : existing.allocatedAreaValue,
            cropIds: updateData.cropIds !== undefined ? updateData.cropIds : existing.cropIds,
        });

        if (existing.status === META_APPROVAL_STATUS.ACCEPTED) {
            await this.validatePartnerShareTotalsWithinLimit({
                ownerUserId: existing.ownerUserId,
                farmId: existing.farmId,
                farmAreaValue,
                farmYearId: nextFarmYearId,
                incomingMemberType: effectiveMemberType,
                incomingMetaType: effectiveMetaType,
                incomingExpenseSharePct: Number(updateData.expenseSharePct ?? existing.expenseSharePct ?? 0),
                incomingIncomeSharePct: Number(updateData.incomeSharePct ?? existing.incomeSharePct ?? 0),
                incomingCategoryExpenseShares: nextCategoryShares ?? existing.categoryExpenseShares,
                incomingAllocatedAreaValue: scopeCheck.allocatedAreaValue,
                incomingCropIds: scopeCheck.cropIds,
                excludeMetaId: id,
            });
        }

        const sanitizedUpdate: Record<string, unknown> = {
            ...updateData,
            ...(updateData.roleCode !== undefined ? { roleCode: normalizeOptionalString(updateData.roleCode) ?? null } : {}),
            ...(updateData.leaseDetails !== undefined ? { leaseDetails: this.sanitizeLeaseDetails(updateData.leaseDetails) } : {}),
            ...(nextCategoryShares !== undefined ? { categoryExpenseShares: nextCategoryShares } : {}),
            ...(updateData.allocatedAreaValue !== undefined ? { allocatedAreaValue: scopeCheck.allocatedAreaValue } : {}),
            ...(updateData.cropIds !== undefined ? { cropIds: scopeCheck.cropIds } : {}),
        };
        delete sanitizedUpdate.autoSyncOwnerShare;

        const updated = await this.update({ _id: id }, { $set: sanitizedUpdate }, { userId: requesterUserId });

        if (existing.metaType === META_RECORD_TYPE.MEMBERSHIP && existing.memberType !== META_MEMBER_TYPE.OWNER) {
            await this.syncOwnerShareMeta({
                ownerUserId: existing.ownerUserId,
                farmId: existing.farmId,
                farmYearId: existing.farmYearId ?? null,
                actorUserId: requesterUserId,
                forceSync: Boolean(updateData.autoSyncOwnerShare),
            });
        }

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

        if (existing.metaType === META_RECORD_TYPE.MEMBERSHIP && existing.memberType !== META_MEMBER_TYPE.OWNER) {
            await this.syncOwnerShareMeta({
                ownerUserId: existing.ownerUserId,
                farmId: existing.farmId,
                farmYearId: existing.farmYearId ?? null,
                actorUserId: requesterUserId,
            });
        }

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
                        categoryExpenseShares: this.sanitizeCategoryExpenseShares(sourceDoc.categoryExpenseShares),
                        allocatedAreaValue: sourceDoc.allocatedAreaValue ?? null,
                        cropIds: [],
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

    async carryForwardYear(payload: TUserFarmMetaCarryForwardPayload, ownerUserId: string, actorUserId: string, isAdmin: boolean): Promise<IUserFarmMetaCarryForwardResult> {
        const targetFarmYear = await this.farmYearService.findByPk(payload.targetFarmYearId);
        if (!targetFarmYear || (!isAdmin && targetFarmYear.userId !== ownerUserId)) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_FARM_META_ERROR_MESSAGES.INVALID_FARM_YEAR);
        }

        const effectiveOwnerId = targetFarmYear.userId;
        const sourceYear = normalizeOptionalString(payload.sourceFarmYearId) ?? null;
        if (sourceYear && sourceYear === targetFarmYear.id) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_FARM_META_ERROR_MESSAGES.INVALID_TRANSFER_TARGET);
        }
        if (sourceYear) {
            const sourceFarmYear = await this.farmYearService.findByPk(sourceYear);
            if (!sourceFarmYear || sourceFarmYear.userId !== effectiveOwnerId) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_FARM_META_ERROR_MESSAGES.INVALID_FARM_YEAR);
            }
        }

        const uniqueFarms = Array.from(new Map(payload.farms.map((f) => [f.farmId, f])).values());

        const result = await runPairedTransaction(async ({ sqlTransaction, mongoSession, registerMongoCompensator }) => {
            let updatedFarmsCount = 0;
            let closedFarmsCount = 0;
            let copiedMembersCount = 0;

            for (const item of uniqueFarms) {
                const farm = await this.farmService.findByPk(item.farmId, { transaction: sqlTransaction });
                if (!farm || farm.userId !== effectiveOwnerId) {
                    throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_FARM_META_ERROR_MESSAGES.INVALID_FARM);
                }

                const existingClosed = Array.isArray(farm.closedFarmYearIds) ? farm.closedFarmYearIds : [];
                const nextClosed = item.keepOpen ? existingClosed.filter((yId) => yId !== targetFarmYear.id) : Array.from(new Set([...existingClosed, targetFarmYear.id]));

                if (nextClosed.length !== existingClosed.length || nextClosed.some((v, idx) => existingClosed[idx] !== v)) {
                    await this.farmService.update({ id: farm.id }, { closedFarmYearIds: nextClosed }, { transaction: sqlTransaction, userId: actorUserId });
                }
                updatedFarmsCount++;

                if (!item.keepOpen) {
                    closedFarmsCount++;
                    continue;
                }

                if (item.copyMembers === false) {
                    continue;
                }

                let sourceRecords = await this.findAll(
                    {
                        farmId: farm.id,
                        status: META_APPROVAL_STATUS.ACCEPTED,
                        ...(sourceYear ? { farmYearId: sourceYear } : { farmYearId: null }),
                    },
                    mongoSession ? { session: mongoSession } : {},
                );

                if (sourceRecords.length === 0 && sourceYear) {
                    sourceRecords = await this.findAll(
                        {
                            farmId: farm.id,
                            status: META_APPROVAL_STATUS.ACCEPTED,
                            farmYearId: null,
                        },
                        mongoSession ? { session: mongoSession } : {},
                    );
                }

                for (const sourceDoc of sourceRecords) {
                    const sourceId = sourceDoc.id ?? String((sourceDoc as unknown as { _id?: unknown })._id ?? "");
                    const existingInTarget = await this.findOne(
                        {
                            farmId: farm.id,
                            farmYearId: targetFarmYear.id,
                            contactId: sourceDoc.contactId ?? null,
                            memberType: sourceDoc.memberType,
                            metaType: sourceDoc.metaType,
                            status: { $in: [META_APPROVAL_STATUS.PENDING, META_APPROVAL_STATUS.ACCEPTED] },
                        },
                        mongoSession ? { session: mongoSession } : {},
                    );

                    if (existingInTarget) {
                        continue;
                    }

                    const newMemberCode = await this.generateNextMemberCode(farm.id, sourceDoc.memberType);
                    const cloned = await this.create(
                        {
                            ownerUserId: effectiveOwnerId,
                            farmId: farm.id,
                            farmYearId: targetFarmYear.id,
                            contactId: sourceDoc.contactId ?? null,
                            memberUserId: sourceDoc.memberUserId ?? null,
                            roleCode: sourceDoc.roleCode ?? null,
                            memberType: sourceDoc.memberType,
                            metaType: sourceDoc.metaType,
                            isSelfMeta: sourceDoc.isSelfMeta,
                            memberCode: newMemberCode,
                            status: META_APPROVAL_STATUS.ACCEPTED,
                            isActive: COMMON_STATUS.ACTIVE,
                            expenseSharePct: sourceDoc.expenseSharePct,
                            incomeSharePct: sourceDoc.incomeSharePct,
                            categoryExpenseShares: this.sanitizeCategoryExpenseShares(sourceDoc.categoryExpenseShares),
                            allocatedAreaValue: sourceDoc.allocatedAreaValue ?? null,
                            cropIds: [],
                            joiningDate: new Date(),
                            transferredFromMetaId: sourceId,
                            leaseDetails: this.sanitizeLeaseDetails(sourceDoc.leaseDetails, true),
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

                    copiedMembersCount++;
                }
            }

            return {
                updatedFarmsCount,
                closedFarmsCount,
                copiedMembersCount,
            };
        });

        await Promise.all(uniqueFarms.map((item) => this.invalidateFarmMetaCache(item.farmId)));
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

        if (existing.metaType === META_RECORD_TYPE.MEMBERSHIP && existing.memberType !== META_MEMBER_TYPE.OWNER) {
            await this.syncOwnerShareMeta({
                ownerUserId: existing.ownerUserId,
                farmId: existing.farmId,
                farmYearId: existing.farmYearId ?? null,
                actorUserId: requesterUserId,
            });
        }

        await this.invalidateFarmMetaCache(existing.farmId);
        return deleted;
    }
}

export type TUserFarmMetaModel = typeof UserFarmMetaModel;
export type TUserFarmMetaDocument = IUserFarmMetaDocument;
