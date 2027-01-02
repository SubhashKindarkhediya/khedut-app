import type { FilterQuery } from "mongoose";
import { delay, inject, injectable } from "tsyringe";
import { COMMON_STATUS, CONTACT_TYPE, DRIVER_FEE_TYPE, EQUIPMENT_META_TYPE, HTTP_STATUS } from "../../constants/app";
import { ERROR_MESSAGES, USER_EQUIPMENT_META_ERROR_MESSAGES } from "../../constants/errorMessages";
import { ApiError } from "../../helpers/apiError";
import { runPairedTransaction } from "../../helpers/pairedTransaction";
import { normalizeOptionalString, normalizeToArray } from "../../helpers/utils";
import type { IUserEquipmentMetaAttributes } from "../../interfaces";
import { UserEquipmentMetaModel } from "../../models/mongodb/userEquipmentMetaModel";
import type { TUserEquipmentMetaContextQuery, TUserEquipmentMetaCreatePayload, TUserEquipmentMetaFilterReqData, TUserEquipmentMetaUpdatePayload } from "../../types";
import type { ICacheService } from "../Contracts/ICacheService";
import type { IContactService } from "../Contracts/IContactService";
import type { IEquipmentService } from "../Contracts/IEquipmentService";
import type { IFarmYearService } from "../Contracts/IFarmYearService";
import type { IMongooseFindOptions } from "../Contracts/IMongooseCommonService";
import type { IUserEquipmentMetaContextResult, IUserEquipmentMetaService } from "../Contracts/IUserEquipmentMetaService";
import { CacheService } from "./cacheService";
import { ContactService } from "./contactService";
import { EquipmentService } from "./equipmentService";
import { FarmYearService } from "./farmYearService";
import { MongooseCommonService } from "./mongooseCommonService";

const META_TYPE_CONTACT_MAP: Partial<Record<EQUIPMENT_META_TYPE, CONTACT_TYPE>> = {
    [EQUIPMENT_META_TYPE.DRIVER]: CONTACT_TYPE.DRIVER,
    [EQUIPMENT_META_TYPE.PARTNER]: CONTACT_TYPE.PARTNER,
};

@injectable()
export class UserEquipmentMetaService extends MongooseCommonService<IUserEquipmentMetaAttributes> implements IUserEquipmentMetaService {
    constructor(
        @inject(delay(() => EquipmentService))
        private equipmentService: IEquipmentService,
        @inject(delay(() => FarmYearService))
        private farmYearService: IFarmYearService,
        @inject(delay(() => ContactService))
        private contactService: IContactService,
        @inject(delay(() => CacheService))
        private cacheService: ICacheService,
    ) {
        super(UserEquipmentMetaModel as unknown as import("mongoose").Model<IUserEquipmentMetaAttributes>);
    }

    private buildContextCacheKey(query: TUserEquipmentMetaContextQuery): string {
        const yearPart = normalizeOptionalString(query.farmYearId) ?? "all";
        const metaTypePart = query.metaType ?? "all";
        const activePart = query.isActive ?? "all";
        return `equipMeta:v2:${query.equipmentId}:${yearPart}:${metaTypePart}:${activePart}`;
    }

    private async invalidateEquipmentMetaCache(equipmentId: string): Promise<void> {
        await this.cacheService.delByPattern(`equipMeta:v2:${equipmentId}:*`);
    }

    private async validatePartnerShareTotalsWithinLimit(params: {
        ownerUserId: string;
        equipmentId: string;
        farmYearId: string | null;
        incomingExpenseSharePct: number;
        incomingIncomeSharePct: number;
        excludeMetaId?: string;
    }): Promise<void> {
        const { ownerUserId, equipmentId, farmYearId, incomingExpenseSharePct, incomingIncomeSharePct, excludeMetaId } = params;

        const filter: FilterQuery<IUserEquipmentMetaAttributes> = {
            ownerUserId,
            equipmentId,
            farmYearId,
            metaType: EQUIPMENT_META_TYPE.PARTNER,
            isActive: COMMON_STATUS.ACTIVE,
        };
        if (excludeMetaId) {
            filter._id = { $ne: excludeMetaId };
        }

        const existingPartners = await this.findAll(filter);
        const expBp = existingPartners.reduce((sum, item) => sum + Math.round(Number(item.expenseSharePct ?? 0) * 100), 0) + Math.round(incomingExpenseSharePct * 100);
        const incBp = existingPartners.reduce((sum, item) => sum + Math.round(Number(item.incomeSharePct ?? 0) * 100), 0) + Math.round(incomingIncomeSharePct * 100);

        if (expBp > 10000 || incBp > 10000) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_EQUIPMENT_META_ERROR_MESSAGES.SHARE_TOTAL_EXCEEDS_100);
        }
    }

    private async clearSiblingPrimary(params: { equipmentId: string; farmYearId: string | null; metaType: EQUIPMENT_META_TYPE; excludeMetaId?: string; actorUserId: string }): Promise<void> {
        const filter: FilterQuery<IUserEquipmentMetaAttributes> = {
            equipmentId: params.equipmentId,
            farmYearId: params.farmYearId,
            metaType: params.metaType,
            isPrimary: true,
        };
        if (params.excludeMetaId) {
            filter._id = { $ne: params.excludeMetaId };
        }
        await UserEquipmentMetaModel.updateMany(filter, { $set: { isPrimary: false, updatedBy: params.actorUserId } }).exec();
    }

    getFilter(reqData: TUserEquipmentMetaFilterReqData): {
        filter: FilterQuery<IUserEquipmentMetaAttributes>;
        options: IMongooseFindOptions<IUserEquipmentMetaAttributes>;
    } {
        const filter: FilterQuery<IUserEquipmentMetaAttributes> = {};

        if (reqData.id !== undefined) {
            filter._id = { $in: normalizeToArray(reqData.id) };
        }
        if (reqData.ownerUserId !== undefined) {
            filter.ownerUserId = { $in: normalizeToArray(reqData.ownerUserId) };
        }
        if (reqData.equipmentId !== undefined) {
            filter.equipmentId = { $in: normalizeToArray(reqData.equipmentId) };
        }
        if (reqData.farmYearId !== undefined) {
            filter.farmYearId = { $in: normalizeToArray(reqData.farmYearId) };
        }
        if (reqData.metaType !== undefined) {
            filter.metaType = { $in: normalizeToArray(reqData.metaType) };
        }
        if (reqData.contactId !== undefined) {
            filter.contactId = { $in: normalizeToArray(reqData.contactId) };
        }
        if (reqData.billingUnit !== undefined) {
            filter.billingUnit = { $in: normalizeToArray(reqData.billingUnit) };
        }
        if (reqData.isPrimary !== undefined) {
            filter.isPrimary = Boolean(reqData.isPrimary);
        }
        if (reqData.isActive !== undefined) {
            filter.isActive = { $in: normalizeToArray(reqData.isActive) };
        }

        if (typeof reqData.search === "string" && reqData.search.trim().length > 0) {
            const regex = new RegExp(reqData.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
            filter.$or = [{ notes: regex }];
        }

        const options: IMongooseFindOptions<IUserEquipmentMetaAttributes> = {
            ...(reqData.page !== undefined ? { page: Number(reqData.page) } : {}),
            ...(reqData.limit !== undefined ? { limit: Number(reqData.limit) } : {}),
            ...(reqData.sort !== undefined ? { sort: reqData.sort } : {}),
            ...(reqData.order !== undefined ? { order: reqData.order } : {}),
        };

        return { filter, options };
    }

    async createMeta(payload: TUserEquipmentMetaCreatePayload, actorUserId: string, isAdmin: boolean): Promise<IUserEquipmentMetaAttributes> {
        const targetOwnerUserId = isAdmin && payload.ownerUserId ? payload.ownerUserId : actorUserId;
        if (!targetOwnerUserId) {
            throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
        }

        const equipment = await this.equipmentService.findByPk(payload.equipmentId);
        if (!equipment || equipment.userId !== targetOwnerUserId) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_EQUIPMENT_META_ERROR_MESSAGES.INVALID_EQUIPMENT);
        }

        const cleanFarmYearId = normalizeOptionalString(payload.farmYearId) ?? null;
        if (cleanFarmYearId) {
            const farmYear = await this.farmYearService.findByPk(cleanFarmYearId);
            if (!farmYear || farmYear.userId !== targetOwnerUserId) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_EQUIPMENT_META_ERROR_MESSAGES.INVALID_FARM_YEAR);
            }
        }

        const metaType = payload.metaType;
        if (!metaType || !Object.values(EQUIPMENT_META_TYPE).includes(metaType)) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, ERROR_MESSAGES.BAD_REQUEST);
        }
        const isActive = payload.isActive ?? COMMON_STATUS.ACTIVE;
        const isPrimary = Boolean(payload.isPrimary);

        if (metaType === EQUIPMENT_META_TYPE.RATE_CARD) {
            if (!payload.billingUnit || payload.defaultRate === undefined || payload.defaultRate === null || Number(payload.defaultRate) < 0) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_EQUIPMENT_META_ERROR_MESSAGES.RATE_CARD_REQUIRED);
            }
        }

        if (metaType === EQUIPMENT_META_TYPE.PARTNER && isActive === COMMON_STATUS.ACTIVE) {
            await this.validatePartnerShareTotalsWithinLimit({
                ownerUserId: targetOwnerUserId,
                equipmentId: equipment.id,
                farmYearId: cleanFarmYearId,
                incomingExpenseSharePct: Number(payload.expenseSharePct ?? 0),
                incomingIncomeSharePct: Number(payload.incomeSharePct ?? 0),
            });
        }

        const created = await runPairedTransaction(async ({ sqlTransaction, mongoSession, registerMongoCompensator }) => {
            let resolvedContactId: string | null = null;

            if (metaType === EQUIPMENT_META_TYPE.DRIVER || metaType === EQUIPMENT_META_TYPE.PARTNER) {
                const cleanContactId = normalizeOptionalString(payload.contactId);
                const cleanContactName = normalizeOptionalString(payload.contactName);
                const cleanContactPhone = normalizeOptionalString(payload.contactPhone);

                if (!cleanContactId && !cleanContactName && !cleanContactPhone) {
                    throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_EQUIPMENT_META_ERROR_MESSAGES.CONTACT_REQUIRED);
                }

                const contact = await this.contactService.resolveOrCreateContact({
                    userId: targetOwnerUserId,
                    contactId: cleanContactId,
                    name: cleanContactName,
                    phone: cleanContactPhone,
                    countryCode: payload.contactCountryCode,
                    contactType: payload.contactType ?? META_TYPE_CONTACT_MAP[metaType] ?? CONTACT_TYPE.OTHER,
                    village: payload.contactVillage,
                    actorUserId,
                    transaction: sqlTransaction,
                });
                resolvedContactId = contact.id;

                const duplicateContactMeta = await this.findOne(
                    {
                        equipmentId: equipment.id,
                        farmYearId: cleanFarmYearId,
                        contactId: resolvedContactId,
                        metaType,
                        isActive: COMMON_STATUS.ACTIVE,
                    },
                    mongoSession ? { session: mongoSession } : {},
                );
                if (duplicateContactMeta) {
                    throw new ApiError(HTTP_STATUS.CONFLICT, USER_EQUIPMENT_META_ERROR_MESSAGES.DUPLICATE_ACTIVE);
                }
            } else if (metaType === EQUIPMENT_META_TYPE.RATE_CARD) {
                const duplicateRate = await this.findOne(
                    {
                        equipmentId: equipment.id,
                        farmYearId: cleanFarmYearId,
                        metaType: EQUIPMENT_META_TYPE.RATE_CARD,
                        billingUnit: payload.billingUnit,
                        isActive: COMMON_STATUS.ACTIVE,
                    },
                    mongoSession ? { session: mongoSession } : {},
                );
                if (duplicateRate) {
                    throw new ApiError(HTTP_STATUS.CONFLICT, USER_EQUIPMENT_META_ERROR_MESSAGES.DUPLICATE_ACTIVE);
                }
            }

            if (isPrimary && (metaType === EQUIPMENT_META_TYPE.DRIVER || metaType === EQUIPMENT_META_TYPE.RATE_CARD)) {
                await this.clearSiblingPrimary({
                    equipmentId: equipment.id,
                    farmYearId: cleanFarmYearId,
                    metaType,
                    actorUserId,
                });
            }

            const newMeta = await this.create(
                {
                    ownerUserId: targetOwnerUserId,
                    equipmentId: equipment.id,
                    farmYearId: cleanFarmYearId,
                    metaType,
                    contactId: resolvedContactId,
                    isPrimary,
                    driverFeeType: metaType === EQUIPMENT_META_TYPE.DRIVER ? (payload.driverFeeType ?? DRIVER_FEE_TYPE.NONE) : DRIVER_FEE_TYPE.NONE,
                    driverFeeValue: metaType === EQUIPMENT_META_TYPE.DRIVER ? Number(payload.driverFeeValue ?? 0) : 0,
                    expenseSharePct: metaType === EQUIPMENT_META_TYPE.PARTNER ? Number(payload.expenseSharePct ?? 0) : 0,
                    incomeSharePct: metaType === EQUIPMENT_META_TYPE.PARTNER ? Number(payload.incomeSharePct ?? 0) : 0,
                    billingUnit: metaType === EQUIPMENT_META_TYPE.RATE_CARD ? (payload.billingUnit ?? null) : null,
                    defaultRate: metaType === EQUIPMENT_META_TYPE.RATE_CARD && payload.defaultRate !== undefined && payload.defaultRate !== null ? Number(payload.defaultRate) : null,
                    isActive,
                    joiningDate: payload.joiningDate ? new Date(payload.joiningDate) : new Date(),
                    endDate: payload.endDate ? new Date(payload.endDate) : null,
                    notes: normalizeOptionalString(payload.notes) ?? null,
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

        await this.invalidateEquipmentMetaCache(equipment.id);
        return created;
    }

    async getContext(query: TUserEquipmentMetaContextQuery, requesterUserId: string, isAdmin: boolean): Promise<IUserEquipmentMetaContextResult> {
        const equipment = await this.equipmentService.findByPk(query.equipmentId);
        if (!equipment) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_EQUIPMENT_META_ERROR_MESSAGES.INVALID_EQUIPMENT);
        }

        if (!isAdmin && equipment.userId !== requesterUserId) {
            throw new ApiError(HTTP_STATUS.FORBIDDEN, USER_EQUIPMENT_META_ERROR_MESSAGES.FORBIDDEN);
        }

        const cacheKey = this.buildContextCacheKey(query);
        const cached = await this.cacheService.get<IUserEquipmentMetaAttributes[]>(cacheKey);
        if (cached) {
            return { fromCache: true, records: cached };
        }

        const filter: FilterQuery<IUserEquipmentMetaAttributes> = {
            equipmentId: query.equipmentId,
        };
        if (query.farmYearId) {
            filter.$or = [{ farmYearId: query.farmYearId }, { farmYearId: null }];
        }
        if (query.metaType) {
            filter.metaType = query.metaType;
        }
        if (query.isActive) {
            filter.isActive = query.isActive;
        }

        const records = await this.findAll(filter, { sort: { isPrimary: -1, createdAt: -1 } });
        await this.cacheService.set(cacheKey, records);

        return { fromCache: false, records };
    }

    async getMetaById(id: string, requesterUserId: string, isAdmin: boolean): Promise<IUserEquipmentMetaAttributes> {
        const record = await this.findById(id);
        if (!record) {
            throw new ApiError(HTTP_STATUS.NOT_FOUND, USER_EQUIPMENT_META_ERROR_MESSAGES.NOT_FOUND);
        }

        if (!isAdmin && record.ownerUserId !== requesterUserId) {
            throw new ApiError(HTTP_STATUS.FORBIDDEN, USER_EQUIPMENT_META_ERROR_MESSAGES.FORBIDDEN);
        }

        return record;
    }

    async updateMeta(id: string, updateData: TUserEquipmentMetaUpdatePayload, requesterUserId: string, isAdmin: boolean): Promise<IUserEquipmentMetaAttributes | null> {
        const existing = await this.findById(id);
        if (!existing) {
            throw new ApiError(HTTP_STATUS.NOT_FOUND, USER_EQUIPMENT_META_ERROR_MESSAGES.NOT_FOUND);
        }
        if (!isAdmin && existing.ownerUserId !== requesterUserId) {
            throw new ApiError(HTTP_STATUS.FORBIDDEN, USER_EQUIPMENT_META_ERROR_MESSAGES.FORBIDDEN);
        }

        if (updateData.farmYearId) {
            const farmYear = await this.farmYearService.findByPk(updateData.farmYearId);
            if (!farmYear || farmYear.userId !== existing.ownerUserId) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_EQUIPMENT_META_ERROR_MESSAGES.INVALID_FARM_YEAR);
            }
        }

        if (updateData.contactId) {
            const contact = await this.contactService.findByPk(updateData.contactId);
            if (!contact || contact.userId !== existing.ownerUserId) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_EQUIPMENT_META_ERROR_MESSAGES.INVALID_CONTACT);
            }
        }

        const nextFarmYearId = updateData.farmYearId !== undefined ? (normalizeOptionalString(updateData.farmYearId) ?? null) : (existing.farmYearId ?? null);
        const nextIsActive = updateData.isActive ?? existing.isActive;

        if (existing.metaType === EQUIPMENT_META_TYPE.PARTNER && nextIsActive === COMMON_STATUS.ACTIVE) {
            await this.validatePartnerShareTotalsWithinLimit({
                ownerUserId: existing.ownerUserId,
                equipmentId: existing.equipmentId,
                farmYearId: nextFarmYearId,
                incomingExpenseSharePct: Number(updateData.expenseSharePct ?? existing.expenseSharePct ?? 0),
                incomingIncomeSharePct: Number(updateData.incomeSharePct ?? existing.incomeSharePct ?? 0),
                excludeMetaId: id,
            });
        }

        if (existing.metaType === EQUIPMENT_META_TYPE.RATE_CARD) {
            const nextUnit = updateData.billingUnit !== undefined ? updateData.billingUnit : existing.billingUnit;
            const nextRate = updateData.defaultRate !== undefined ? updateData.defaultRate : existing.defaultRate;
            if (!nextUnit || nextRate === undefined || nextRate === null || Number(nextRate) < 0) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_EQUIPMENT_META_ERROR_MESSAGES.RATE_CARD_REQUIRED);
            }
            if (nextIsActive === COMMON_STATUS.ACTIVE) {
                const dupRate = await this.findOne({
                    _id: { $ne: id },
                    equipmentId: existing.equipmentId,
                    farmYearId: nextFarmYearId,
                    metaType: EQUIPMENT_META_TYPE.RATE_CARD,
                    billingUnit: nextUnit,
                    isActive: COMMON_STATUS.ACTIVE,
                });
                if (dupRate) {
                    throw new ApiError(HTTP_STATUS.CONFLICT, USER_EQUIPMENT_META_ERROR_MESSAGES.DUPLICATE_ACTIVE);
                }
            }
        }

        if (updateData.isPrimary && (existing.metaType === EQUIPMENT_META_TYPE.DRIVER || existing.metaType === EQUIPMENT_META_TYPE.RATE_CARD)) {
            await this.clearSiblingPrimary({
                equipmentId: existing.equipmentId,
                farmYearId: nextFarmYearId,
                metaType: existing.metaType,
                excludeMetaId: id,
                actorUserId: requesterUserId,
            });
        }

        const sanitizedPatch: Record<string, unknown> = { ...updateData };
        if (updateData.farmYearId !== undefined) {
            sanitizedPatch.farmYearId = nextFarmYearId;
        }
        if (updateData.notes !== undefined) {
            sanitizedPatch.notes = normalizeOptionalString(updateData.notes) ?? null;
        }

        const updated = await this.update({ _id: id }, { $set: sanitizedPatch }, { userId: requesterUserId });
        await this.invalidateEquipmentMetaCache(existing.equipmentId);
        return updated;
    }

    async softDeleteMeta(id: string, requesterUserId: string, isAdmin: boolean): Promise<{ deletedCount: number }> {
        const existing = await this.findById(id);
        if (!existing) {
            throw new ApiError(HTTP_STATUS.NOT_FOUND, USER_EQUIPMENT_META_ERROR_MESSAGES.NOT_FOUND);
        }
        if (!isAdmin && existing.ownerUserId !== requesterUserId) {
            throw new ApiError(HTTP_STATUS.FORBIDDEN, USER_EQUIPMENT_META_ERROR_MESSAGES.FORBIDDEN);
        }

        const deleted = await this.delete({ _id: id }, { userId: requesterUserId });
        await this.invalidateEquipmentMetaCache(existing.equipmentId);
        return deleted;
    }
}
