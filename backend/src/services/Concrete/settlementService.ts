import { type Includeable, Op, type WhereOptions } from "sequelize";
import { delay, inject, injectable } from "tsyringe";
import {
    AUDIT_ACTION,
    AUDIT_ENTITY_TYPE,
    ENTRY_SOURCE,
    EXPENSE_ALLOCATION_SCOPE,
    EXPENSE_CATEGORY,
    EXPENSE_KIND,
    EXPENSE_REF_TYPE,
    EXPENSE_SPLIT_MODE,
    HTTP_STATUS,
    META_APPROVAL_STATUS,
    META_MEMBER_TYPE,
    META_RECORD_TYPE,
    PAYMENT_MODE,
    PAYMENT_TARGET_TYPE,
} from "../../constants/app";
import { ERROR_MESSAGES, EXPENSE_ERROR_MESSAGES, SETTLEMENT_ERROR_MESSAGES } from "../../constants/errorMessages";
import { ApiError } from "../../helpers/apiError";
import { computePaymentStatus, fromPaise, splitIntegerByWeights, toPaise } from "../../helpers/moneyHelper";
import { normalizeOptionalString, normalizeToArray, parseSequelizeOrder, toIsoDateOnly } from "../../helpers/utils";
import type { IPartnerSettlementAttributes } from "../../interfaces";
import { UserFarmMetaModel } from "../../models/mongodb/userFarmMetaModel";
import { sequelize } from "../../models/psql";
import { Contact } from "../../models/psql/contactModel";
import { Crop } from "../../models/psql/cropModel";
import { ExpenseAllocation } from "../../models/psql/expenseAllocationModel";
import { Expense } from "../../models/psql/expenseModel";
import { Farm } from "../../models/psql/farmModel";
import { FarmYear } from "../../models/psql/farmYearModel";
import { IncomeAllocation } from "../../models/psql/incomeAllocationModel";
import { Income } from "../../models/psql/incomeModel";
import { LabourEntry } from "../../models/psql/labourEntryModel";
import { Payment } from "../../models/psql/paymentModel";
import { PartnerSettlement } from "../../models/psql/settlementModel";
import type { TPartnerSettlementCreatePayload, TPartnerSettlementUpdatePayload, TSettlementCalculateQuery, TSyncLeaseRentPayload } from "../../types";
import type { IAuditLogService } from "../Contracts/IAuditLogService";
import type { ISequelizeFilterResult, ISequelizePaginationFindOptions } from "../Contracts/ISequelizeCommonService";
import type { IPartnerLedgerPosition, ISettlementCalculationResult, ISettlementService, ISettlementTransferSuggestion, TSettlementFilterReqData } from "../Contracts/ISettlementService";
import { AuditLogService } from "./auditLogService";
import { SequelizeCommonService } from "./sequelizeCommonService";

@injectable()
export class SettlementService extends SequelizeCommonService<PartnerSettlement> implements ISettlementService {
    constructor(
        @inject(delay(() => AuditLogService))
        private auditLogService: IAuditLogService,
    ) {
        super(PartnerSettlement);
    }

    private addDocsDetails(): Includeable[] {
        return [
            { model: Farm, as: "farm", attributes: ["id", "name", "landType"], required: false },
            { model: FarmYear, as: "farmYear", attributes: ["id", "label", "isCurrent"], required: false },
            { model: Crop, as: "crop", attributes: ["id", "cropCode", "cropName", "seasonType"], required: false },
            { model: Contact, as: "fromContact", attributes: ["id", "name", "phone", "isSelf"], required: false },
            { model: Contact, as: "toContact", attributes: ["id", "name", "phone", "isSelf"], required: false },
        ];
    }

    getFilter(reqData: TSettlementFilterReqData): ISequelizeFilterResult<PartnerSettlement, IPartnerSettlementAttributes> {
        const where: WhereOptions<IPartnerSettlementAttributes> = {};

        if (reqData.id !== undefined) {
            Object.assign(where, { id: { [Op.in]: normalizeToArray(reqData.id) } });
        }
        if (reqData.userId !== undefined) {
            Object.assign(where, { userId: { [Op.in]: normalizeToArray(reqData.userId) } });
        }
        if (reqData.farmYearId !== undefined) {
            Object.assign(where, { farmYearId: { [Op.in]: normalizeToArray(reqData.farmYearId) } });
        }
        if (reqData.farmId !== undefined) {
            Object.assign(where, { farmId: { [Op.in]: normalizeToArray(reqData.farmId) } });
        }
        if (reqData.cropId !== undefined) {
            Object.assign(where, { cropId: { [Op.in]: normalizeToArray(reqData.cropId) } });
        }
        if (reqData.fromContactId !== undefined) {
            Object.assign(where, { fromContactId: { [Op.in]: normalizeToArray(reqData.fromContactId) } });
        }
        if (reqData.toContactId !== undefined) {
            Object.assign(where, { toContactId: { [Op.in]: normalizeToArray(reqData.toContactId) } });
        }
        if (reqData.paymentMode !== undefined) {
            Object.assign(where, { paymentMode: { [Op.in]: normalizeToArray(reqData.paymentMode) } });
        }

        if (reqData.startDate !== undefined || reqData.endDate !== undefined) {
            const dateFilter: Record<symbol, string> = {};
            if (reqData.startDate) {
                dateFilter[Op.gte] = toIsoDateOnly(reqData.startDate);
            }
            if (reqData.endDate) {
                dateFilter[Op.lte] = toIsoDateOnly(reqData.endDate);
            }
            Object.assign(where, { settledOn: dateFilter });
        }

        if (typeof reqData.search === "string" && reqData.search.trim().length > 0) {
            const pattern = `%${reqData.search.trim()}%`;
            Object.assign(where, {
                [Op.or]: [{ referenceNo: { [Op.iLike]: pattern } }, { notes: { [Op.iLike]: pattern } }],
            });
        }

        const options: ISequelizePaginationFindOptions<PartnerSettlement> = {
            order: parseSequelizeOrder(reqData.order, reqData.sort),
            include: this.addDocsDetails(),
            ...(reqData.page !== undefined ? { page: Number(reqData.page) } : {}),
            ...(reqData.limit !== undefined ? { limit: Number(reqData.limit) } : {}),
        };

        return { where, options };
    }

    async createSettlement(payload: TPartnerSettlementCreatePayload, actorUserId: string, isAdmin: boolean): Promise<PartnerSettlement | null> {
        const targetOwnerUserId = isAdmin && payload.userId ? payload.userId : actorUserId;
        if (!targetOwnerUserId) {
            throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
        }

        if (payload.fromContactId === payload.toContactId) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, SETTLEMENT_ERROR_MESSAGES.SAME_PARTNER_NOT_ALLOWED);
        }

        const farm = await Farm.findByPk(payload.farmId);
        if (!farm || farm.userId !== targetOwnerUserId) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, SETTLEMENT_ERROR_MESSAGES.INVALID_FARM);
        }

        const farmYear = await FarmYear.findByPk(payload.farmYearId);
        if (!farmYear || farmYear.userId !== targetOwnerUserId) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, SETTLEMENT_ERROR_MESSAGES.INVALID_FARM_YEAR);
        }

        const cleanCropId = normalizeOptionalString(payload.cropId) ?? null;
        if (cleanCropId) {
            const crop = await Crop.findByPk(cleanCropId);
            if (!crop || crop.userId !== targetOwnerUserId || crop.farmId !== farm.id || crop.farmYearId !== farmYear.id) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, SETTLEMENT_ERROR_MESSAGES.INVALID_CROP);
            }
        }

        const [fromContact, toContact] = await Promise.all([Contact.findByPk(payload.fromContactId), Contact.findByPk(payload.toContactId)]);
        if (!fromContact || fromContact.userId !== targetOwnerUserId || !toContact || toContact.userId !== targetOwnerUserId) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, SETTLEMENT_ERROR_MESSAGES.INVALID_CONTACT);
        }

        const amountPaise = toPaise(payload.amount);
        const created = await this.create(
            {
                userId: targetOwnerUserId,
                farmYearId: farmYear.id,
                farmId: farm.id,
                cropId: cleanCropId,
                fromContactId: fromContact.id,
                toContactId: toContact.id,
                amount: fromPaise(amountPaise),
                settledOn: toIsoDateOnly(payload.settledOn),
                paymentMode: payload.paymentMode ?? PAYMENT_MODE.CASH,
                referenceNo: normalizeOptionalString(payload.referenceNo) ?? null,
                notes: normalizeOptionalString(payload.notes) ?? null,
            },
            { userId: actorUserId },
        );

        const hydrated = await this.findByPk(created.id, { include: this.addDocsDetails() });

        await this.auditLogService.recordAudit({
            ownerUserId: targetOwnerUserId,
            actorUserId,
            entityType: AUDIT_ENTITY_TYPE.SETTLEMENT,
            entityId: created.id,
            action: AUDIT_ACTION.SETTLE,
            farmId: farm.id,
            farmYearId: farmYear.id,
            afterData: hydrated,
            summary: `Settlement ₹${fromPaise(amountPaise)} from ${fromContact.name} to ${toContact.name}`,
        });

        return hydrated;
    }

    async getSettlementById(id: string, requesterUserId: string, isAdmin: boolean): Promise<PartnerSettlement> {
        const record = await this.findByPk(id, { include: this.addDocsDetails() });
        if (!record) {
            throw new ApiError(HTTP_STATUS.NOT_FOUND, SETTLEMENT_ERROR_MESSAGES.NOT_FOUND);
        }
        if (!isAdmin && record.userId !== requesterUserId) {
            throw new ApiError(HTTP_STATUS.FORBIDDEN, SETTLEMENT_ERROR_MESSAGES.FORBIDDEN);
        }
        return record;
    }

    async updateSettlement(payload: TPartnerSettlementUpdatePayload, actorUserId: string, isAdmin: boolean): Promise<PartnerSettlement | null> {
        const existing = await this.findByPk(payload.id, { include: this.addDocsDetails() });
        if (!existing) {
            throw new ApiError(HTTP_STATUS.NOT_FOUND, SETTLEMENT_ERROR_MESSAGES.NOT_FOUND);
        }
        if (!isAdmin && existing.userId !== actorUserId) {
            throw new ApiError(HTTP_STATUS.FORBIDDEN, SETTLEMENT_ERROR_MESSAGES.FORBIDDEN);
        }

        const snapshot = existing.toJSON();
        const nextFrom = payload.fromContactId ?? existing.fromContactId;
        const nextTo = payload.toContactId ?? existing.toContactId;

        if (nextFrom === nextTo) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, SETTLEMENT_ERROR_MESSAGES.SAME_PARTNER_NOT_ALLOWED);
        }

        if (payload.fromContactId || payload.toContactId) {
            const [fromContact, toContact] = await Promise.all([Contact.findByPk(nextFrom), Contact.findByPk(nextTo)]);
            if (!fromContact || fromContact.userId !== existing.userId || !toContact || toContact.userId !== existing.userId) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, SETTLEMENT_ERROR_MESSAGES.INVALID_CONTACT);
            }
        }

        await this.update(
            { id: existing.id },
            {
                fromContactId: nextFrom,
                toContactId: nextTo,
                ...(payload.amount !== undefined ? { amount: fromPaise(toPaise(payload.amount)) } : {}),
                ...(payload.settledOn !== undefined ? { settledOn: toIsoDateOnly(payload.settledOn) } : {}),
                ...(payload.paymentMode !== undefined ? { paymentMode: payload.paymentMode } : {}),
                ...(payload.referenceNo !== undefined ? { referenceNo: normalizeOptionalString(payload.referenceNo) ?? null } : {}),
                ...(payload.notes !== undefined ? { notes: normalizeOptionalString(payload.notes) ?? null } : {}),
            },
            { userId: actorUserId },
        );

        const hydrated = await this.findByPk(existing.id, { include: this.addDocsDetails() });

        await this.auditLogService.recordAudit({
            ownerUserId: existing.userId,
            actorUserId,
            entityType: AUDIT_ENTITY_TYPE.SETTLEMENT,
            entityId: existing.id,
            action: AUDIT_ACTION.UPDATE,
            farmId: existing.farmId,
            farmYearId: existing.farmYearId,
            beforeData: snapshot,
            afterData: hydrated,
            summary: `Updated settlement ${existing.id}`,
        });

        return hydrated;
    }

    async deleteSettlement(id: string, actorUserId: string, isAdmin: boolean): Promise<{ deletedCount: number }> {
        const existing = await this.findByPk(id, { include: this.addDocsDetails() });
        if (!existing) {
            throw new ApiError(HTTP_STATUS.NOT_FOUND, SETTLEMENT_ERROR_MESSAGES.NOT_FOUND);
        }
        if (!isAdmin && existing.userId !== actorUserId) {
            throw new ApiError(HTTP_STATUS.FORBIDDEN, SETTLEMENT_ERROR_MESSAGES.FORBIDDEN);
        }

        const snapshot = existing.toJSON();
        const deletedCount = await this.delete({ id: existing.id }, { userId: actorUserId });

        if (deletedCount > 0) {
            await this.auditLogService.recordAudit({
                ownerUserId: existing.userId,
                actorUserId,
                entityType: AUDIT_ENTITY_TYPE.SETTLEMENT,
                entityId: existing.id,
                action: AUDIT_ACTION.DELETE,
                farmId: existing.farmId,
                farmYearId: existing.farmYearId,
                beforeData: snapshot,
                summary: `Deleted settlement of ₹${existing.amount}`,
            });
        }

        return { deletedCount };
    }

    async calculateSettlement(query: TSettlementCalculateQuery, requesterUserId: string, isAdmin: boolean): Promise<ISettlementCalculationResult> {
        const farm = await Farm.findByPk(query.farmId);
        if (!farm || (!isAdmin && farm.userId !== requesterUserId)) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, SETTLEMENT_ERROR_MESSAGES.INVALID_FARM);
        }

        const ownerUserId = farm.userId;
        const farmYear = await FarmYear.findByPk(query.farmYearId);
        if (!farmYear || farmYear.userId !== ownerUserId) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, SETTLEMENT_ERROR_MESSAGES.INVALID_FARM_YEAR);
        }

        const cleanCropId = normalizeOptionalString(query.cropId) ?? null;
        if (cleanCropId) {
            const crop = await Crop.findByPk(cleanCropId);
            if (!crop || crop.userId !== ownerUserId || crop.farmId !== farm.id || crop.farmYearId !== farmYear.id) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, SETTLEMENT_ERROR_MESSAGES.INVALID_CROP);
            }
        }

        const yearMetas = await UserFarmMetaModel.find({
            ownerUserId,
            farmId: farm.id,
            farmYearId: farmYear.id,
            status: META_APPROVAL_STATUS.ACCEPTED,
        });

        const metas =
            yearMetas.length > 0
                ? yearMetas
                : await UserFarmMetaModel.find({
                      ownerUserId,
                      farmId: farm.id,
                      farmYearId: null,
                      status: META_APPROVAL_STATUS.ACCEPTED,
                  });

        const shareCandidates = metas.filter((m) => {
            if (!m.contactId || m.isSelfMeta || m.metaType !== META_RECORD_TYPE.MEMBERSHIP) return false;
            const hasCategoryShare = Object.values(m.categoryExpenseShares || {}).some((v) => Number(v) > 0);
            return Number(m.expenseSharePct) > 0 || Number(m.incomeSharePct) > 0 || hasCategoryShare;
        });

        if (shareCandidates.length === 0) {
            return {
                farmId: farm.id,
                farmName: farm.name,
                farmYearId: farmYear.id,
                farmYearLabel: farmYear.label,
                cropId: cleanCropId,
                isSoloFarm: true,
                totals: { totalPaidExpenses: 0, totalReceivedIncome: 0, totalSettled: 0 },
                partners: [],
                transfers: [],
            };
        }

        const partnerMap = new Map<
            string,
            {
                contactId: string;
                memberType: string;
                expenseSharePct: number;
                incomeSharePct: number;
                categoryExpenseShares: Record<string, number>;
                allocatedAreaValue: number | null;
                cropIds: string[];
            }
        >();
        for (const meta of shareCandidates) {
            const cId = meta.contactId as string;
            const metaCategories = meta.categoryExpenseShares || {};
            const metaCrops = Array.isArray(meta.cropIds) ? meta.cropIds : [];
            const metaArea = meta.allocatedAreaValue !== undefined && meta.allocatedAreaValue !== null ? Number(meta.allocatedAreaValue) : null;
            const prev = partnerMap.get(cId);
            if (prev) {
                prev.expenseSharePct = Number((prev.expenseSharePct + Number(meta.expenseSharePct ?? 0)).toFixed(2));
                prev.incomeSharePct = Number((prev.incomeSharePct + Number(meta.incomeSharePct ?? 0)).toFixed(2));
                for (const [catKey, catPct] of Object.entries(metaCategories)) {
                    prev.categoryExpenseShares[catKey] = Number(((prev.categoryExpenseShares[catKey] ?? 0) + Number(catPct ?? 0)).toFixed(2));
                }
                if (metaArea !== null) {
                    prev.allocatedAreaValue = Number(((prev.allocatedAreaValue ?? 0) + metaArea).toFixed(2));
                }
                prev.cropIds = Array.from(new Set([...prev.cropIds, ...metaCrops]));
            } else {
                const clonedCategories: Record<string, number> = {};
                for (const [catKey, catPct] of Object.entries(metaCategories)) {
                    clonedCategories[catKey] = Number(catPct ?? 0);
                }
                partnerMap.set(cId, {
                    contactId: cId,
                    memberType: meta.memberType,
                    expenseSharePct: Number(meta.expenseSharePct ?? 0),
                    incomeSharePct: Number(meta.incomeSharePct ?? 0),
                    categoryExpenseShares: clonedCategories,
                    allocatedAreaValue: metaArea,
                    cropIds: metaCrops,
                });
            }
        }

        const farmArea = Number(farm.areaValue ?? 0);
        const getEffectiveRatio = (p: { memberType: string; allocatedAreaValue: number | null }): number => {
            if (p.memberType === META_MEMBER_TYPE.OWNER || !p.allocatedAreaValue || farmArea <= 0) return 1;
            return Math.min(1, p.allocatedAreaValue / farmArea);
        };

        const totalExpenseBp = Array.from(partnerMap.values()).reduce((acc, p) => acc + Math.round(p.expenseSharePct * getEffectiveRatio(p) * 100), 0);
        const totalIncomeBp = Array.from(partnerMap.values()).reduce((acc, p) => acc + Math.round(p.incomeSharePct * getEffectiveRatio(p) * 100), 0);

        if (totalExpenseBp !== 10000 || totalIncomeBp !== 10000) {
            throw new ApiError(
                HTTP_STATUS.BAD_REQUEST,
                `${SETTLEMENT_ERROR_MESSAGES.SHARES_MUST_TOTAL_100} (Expense: ${(totalExpenseBp / 100).toFixed(2)}%, Income: ${(totalIncomeBp / 100).toFixed(2)}%)`,
            );
        }

        const expenses = await Expense.findAll({
            where: { userId: ownerUserId, farmYearId: farmYear.id },
        });
        const expenseById = new Map(expenses.map((e) => [e.id, e]));

        const expAllocations = expenses.length
            ? await ExpenseAllocation.findAll({
                  where: {
                      expenseId: { [Op.in]: expenses.map((e) => e.id) },
                      ...(cleanCropId ? { cropId: cleanCropId } : { farmId: farm.id }),
                  },
              })
            : [];

        const scopedExpenseWeightMap = new Map<string, number>();
        const expAllocsByExpenseId = new Map<string, typeof expAllocations>();
        for (const alloc of expAllocations) {
            scopedExpenseWeightMap.set(alloc.expenseId, (scopedExpenseWeightMap.get(alloc.expenseId) ?? 0) + toPaise(alloc.allocatedAmount));
            const list = expAllocsByExpenseId.get(alloc.expenseId) ?? [];
            list.push(alloc);
            expAllocsByExpenseId.set(alloc.expenseId, list);
        }
        if (!cleanCropId) {
            for (const exp of expenses) {
                if (exp.allocationScope === EXPENSE_ALLOCATION_SCOPE.GENERAL && exp.farmId === farm.id) {
                    scopedExpenseWeightMap.set(exp.id, toPaise(exp.totalAmount));
                }
            }
        }

        const scopedExpenseIds = Array.from(scopedExpenseWeightMap.keys());
        const linkedLabours = scopedExpenseIds.length
            ? await LabourEntry.findAll({
                  where: { expenseId: { [Op.in]: scopedExpenseIds } },
                  attributes: ["id", "expenseId"],
              })
            : [];
        const labourToExpenseMap = new Map<string, string>();
        for (const l of linkedLabours) {
            if (l.expenseId) {
                labourToExpenseMap.set(l.id, l.expenseId);
            }
        }

        const expPayFilters: WhereOptions[] = [];
        if (scopedExpenseIds.length > 0) {
            expPayFilters.push({ targetType: PAYMENT_TARGET_TYPE.EXPENSE, targetId: { [Op.in]: scopedExpenseIds } });
        }
        if (linkedLabours.length > 0) {
            expPayFilters.push({ targetType: PAYMENT_TARGET_TYPE.LABOUR_ENTRY, targetId: { [Op.in]: linkedLabours.map((l) => l.id) } });
        }

        const expensePayments = expPayFilters.length > 0 ? await Payment.findAll({ where: { [Op.or]: expPayFilters } }) : [];

        const paidExpensesByPartner = new Map<string, number>();
        const paidPaiseByExpense = new Map<string, number>();
        let totalPaidExpensesPaise = 0;

        for (const pay of expensePayments) {
            const expId = pay.targetType === PAYMENT_TARGET_TYPE.LABOUR_ENTRY ? labourToExpenseMap.get(pay.targetId) : pay.targetId;
            if (!expId) continue;
            const exp = expenseById.get(expId);
            if (!exp) continue;

            const expTotalPaise = toPaise(exp.totalAmount);
            const scopeWeightPaise = scopedExpenseWeightMap.get(expId) ?? 0;
            if (expTotalPaise <= 0 || scopeWeightPaise <= 0) continue;

            const payPaise = toPaise(pay.amount);
            const attributedPaise = Math.round((payPaise * scopeWeightPaise) / expTotalPaise);

            totalPaidExpensesPaise += attributedPaise;
            paidExpensesByPartner.set(pay.partnerContactId, (paidExpensesByPartner.get(pay.partnerContactId) ?? 0) + attributedPaise);
            paidPaiseByExpense.set(expId, (paidPaiseByExpense.get(expId) ?? 0) + attributedPaise);

            if (!partnerMap.has(pay.partnerContactId)) {
                partnerMap.set(pay.partnerContactId, {
                    contactId: pay.partnerContactId,
                    memberType: META_MEMBER_TYPE.PARTNER,
                    expenseSharePct: 0,
                    incomeSharePct: 0,
                    categoryExpenseShares: {},
                    allocatedAreaValue: null,
                    cropIds: [],
                });
            }

            if (Array.isArray(exp.partnerShareOverrides)) {
                for (const overrideItem of exp.partnerShareOverrides) {
                    if (overrideItem?.contactId && !partnerMap.has(overrideItem.contactId)) {
                        partnerMap.set(overrideItem.contactId, {
                            contactId: overrideItem.contactId,
                            memberType: META_MEMBER_TYPE.PARTNER,
                            expenseSharePct: 0,
                            incomeSharePct: 0,
                            categoryExpenseShares: {},
                            allocatedAreaValue: null,
                            cropIds: [],
                        });
                    }
                }
            }
        }

        const incomes = await Income.findAll({
            where: { userId: ownerUserId, farmYearId: farmYear.id },
        });
        const incomeById = new Map(incomes.map((i) => [i.id, i]));

        const incAllocations = incomes.length
            ? await IncomeAllocation.findAll({
                  where: {
                      incomeId: { [Op.in]: incomes.map((i) => i.id) },
                      ...(cleanCropId ? { cropId: cleanCropId } : { farmId: farm.id }),
                  },
              })
            : [];

        const scopedIncomeWeightMap = new Map<string, number>();
        const incAllocsByIncomeId = new Map<string, typeof incAllocations>();
        for (const alloc of incAllocations) {
            scopedIncomeWeightMap.set(alloc.incomeId, (scopedIncomeWeightMap.get(alloc.incomeId) ?? 0) + toPaise(alloc.allocatedAmount));
            const list = incAllocsByIncomeId.get(alloc.incomeId) ?? [];
            list.push(alloc);
            incAllocsByIncomeId.set(alloc.incomeId, list);
        }
        if (!cleanCropId) {
            for (const inc of incomes) {
                if (inc.allocationScope === EXPENSE_ALLOCATION_SCOPE.GENERAL && inc.farmId === farm.id) {
                    scopedIncomeWeightMap.set(inc.id, toPaise(inc.totalAmount));
                }
            }
        }

        const scopedIncomeIds = Array.from(scopedIncomeWeightMap.keys());
        const incomePayments = scopedIncomeIds.length
            ? await Payment.findAll({
                  where: { targetType: PAYMENT_TARGET_TYPE.INCOME, targetId: { [Op.in]: scopedIncomeIds } },
              })
            : [];

        const receivedIncomeByPartner = new Map<string, number>();
        const receivedPaiseByIncome = new Map<string, number>();
        let totalReceivedIncomePaise = 0;

        for (const pay of incomePayments) {
            const inc = incomeById.get(pay.targetId);
            if (!inc) continue;
            const incTotalPaise = toPaise(inc.totalAmount);
            const scopeWeightPaise = scopedIncomeWeightMap.get(inc.id) ?? 0;
            if (incTotalPaise <= 0 || scopeWeightPaise <= 0) continue;

            const payPaise = toPaise(pay.amount);
            const attributedPaise = Math.round((payPaise * scopeWeightPaise) / incTotalPaise);

            totalReceivedIncomePaise += attributedPaise;
            receivedIncomeByPartner.set(pay.partnerContactId, (receivedIncomeByPartner.get(pay.partnerContactId) ?? 0) + attributedPaise);
            receivedPaiseByIncome.set(inc.id, (receivedPaiseByIncome.get(inc.id) ?? 0) + attributedPaise);

            if (!partnerMap.has(pay.partnerContactId)) {
                partnerMap.set(pay.partnerContactId, {
                    contactId: pay.partnerContactId,
                    memberType: META_MEMBER_TYPE.PARTNER,
                    expenseSharePct: 0,
                    incomeSharePct: 0,
                    categoryExpenseShares: {},
                    allocatedAreaValue: null,
                    cropIds: [],
                });
            }

            if (Array.isArray(inc.partnerShareOverrides)) {
                for (const overrideItem of inc.partnerShareOverrides) {
                    if (overrideItem?.contactId && !partnerMap.has(overrideItem.contactId)) {
                        partnerMap.set(overrideItem.contactId, {
                            contactId: overrideItem.contactId,
                            memberType: META_MEMBER_TYPE.PARTNER,
                            expenseSharePct: 0,
                            incomeSharePct: 0,
                            categoryExpenseShares: {},
                            allocatedAreaValue: null,
                            cropIds: [],
                        });
                    }
                }
            }
        }

        const recordedSettlements = await PartnerSettlement.findAll({
            where: {
                userId: ownerUserId,
                farmId: farm.id,
                farmYearId: farmYear.id,
                ...(cleanCropId ? { cropId: cleanCropId } : {}),
            },
        });

        const settledPaidMap = new Map<string, number>();
        const settledReceivedMap = new Map<string, number>();
        let totalSettledPaise = 0;

        for (const st of recordedSettlements) {
            const amtPaise = toPaise(st.amount);
            totalSettledPaise += amtPaise;
            settledPaidMap.set(st.fromContactId, (settledPaidMap.get(st.fromContactId) ?? 0) + amtPaise);
            settledReceivedMap.set(st.toContactId, (settledReceivedMap.get(st.toContactId) ?? 0) + amtPaise);

            if (!partnerMap.has(st.fromContactId)) {
                partnerMap.set(st.fromContactId, {
                    contactId: st.fromContactId,
                    memberType: META_MEMBER_TYPE.PARTNER,
                    expenseSharePct: 0,
                    incomeSharePct: 0,
                    categoryExpenseShares: {},
                    allocatedAreaValue: null,
                    cropIds: [],
                });
            }
            if (!partnerMap.has(st.toContactId)) {
                partnerMap.set(st.toContactId, {
                    contactId: st.toContactId,
                    memberType: META_MEMBER_TYPE.PARTNER,
                    expenseSharePct: 0,
                    incomeSharePct: 0,
                    categoryExpenseShares: {},
                    allocatedAreaValue: null,
                    cropIds: [],
                });
            }
        }

        const partnersList = Array.from(partnerMap.values());
        const contacts = await Contact.findAll({
            where: { id: { [Op.in]: partnersList.map((p) => p.contactId) } },
            attributes: ["id", "name", "phone"],
        });
        const contactMap = new Map(contacts.map((c) => [c.id, c]));

        const ownerIndex = partnersList.findIndex((p) => p.memberType === META_MEMBER_TYPE.OWNER);
        const getPartnerScopeFactor = (
            partner: (typeof partnersList)[number],
            allocRows: Array<{ cropId: string; allocatedAmount: number | string }>,
            totalScopedPaise: number,
            allocationScope: EXPENSE_ALLOCATION_SCOPE,
        ): number => {
            if (partner.memberType === META_MEMBER_TYPE.OWNER) return 1;
            const partialRatio = partner.allocatedAreaValue && farmArea > 0 ? Math.min(1, partner.allocatedAreaValue / farmArea) : 1;

            if (partner.cropIds.length > 0 && allocationScope !== EXPENSE_ALLOCATION_SCOPE.GENERAL && totalScopedPaise > 0) {
                const matchedPaise = allocRows.filter((a) => partner.cropIds.includes(a.cropId)).reduce((sum, a) => sum + toPaise(a.allocatedAmount), 0);
                if (matchedPaise > 0) {
                    return Math.min(1, matchedPaise / totalScopedPaise);
                }
                if (allocRows.length > 0) {
                    return 0;
                }
            }
            return partialRatio;
        };

        const resolveWeightsWithOwnerRemainder = (nonOwnerWeightsBp: number[]): number[] => {
            if (ownerIndex < 0) return nonOwnerWeightsBp;
            const nonOwnerSum = nonOwnerWeightsBp.reduce((sum, w, idx) => (idx === ownerIndex ? sum : sum + w), 0);
            const finalWeights = [...nonOwnerWeightsBp];
            finalWeights[ownerIndex] = Math.max(0, 10000 - nonOwnerSum);
            return finalWeights;
        };

        const expectedExpensesByPartner = new Map<string, number>();
        for (const [expId, expPaidPaise] of paidPaiseByExpense.entries()) {
            const exp = expenseById.get(expId);
            if (!exp || expPaidPaise <= 0) continue;

            let weightsBp: number[];
            if (Array.isArray(exp.partnerShareOverrides) && exp.partnerShareOverrides.length > 0) {
                const overrideMap = new Map<string, number>(exp.partnerShareOverrides.map((o) => [o.contactId, Math.round(Number(o.sharePct ?? 0) * 100)]));
                weightsBp = partnersList.map((p) => overrideMap.get(p.contactId) ?? 0);
            } else {
                const expAllocs = expAllocsByExpenseId.get(expId) ?? [];
                const scopedPaise = scopedExpenseWeightMap.get(expId) ?? expPaidPaise;
                const rawNonOwnerWeights = partnersList.map((p) => {
                    if (p.memberType === META_MEMBER_TYPE.OWNER) return 0;
                    const catShare = p.categoryExpenseShares?.[exp.category];
                    const pct = catShare !== undefined && catShare !== null ? Number(catShare) : p.expenseSharePct;
                    const factor = getPartnerScopeFactor(p, expAllocs, scopedPaise, exp.allocationScope);
                    return Math.round(pct * factor * 100);
                });
                weightsBp = resolveWeightsWithOwnerRemainder(rawNonOwnerWeights);
            }

            if (weightsBp.reduce((sum, w) => sum + w, 0) <= 0) {
                weightsBp = resolveWeightsWithOwnerRemainder(partnersList.map((p) => (p.memberType === META_MEMBER_TYPE.OWNER ? 0 : Math.round(p.expenseSharePct * getEffectiveRatio(p) * 100))));
            }

            const distributed = splitIntegerByWeights(expPaidPaise, weightsBp);
            for (let i = 0; i < partnersList.length; i++) {
                const cId = partnersList[i].contactId;
                expectedExpensesByPartner.set(cId, (expectedExpensesByPartner.get(cId) ?? 0) + (distributed[i] ?? 0));
            }
        }

        const expectedIncomeByPartner = new Map<string, number>();
        for (const [incId, incReceivedPaise] of receivedPaiseByIncome.entries()) {
            const inc = incomeById.get(incId);
            if (!inc || incReceivedPaise <= 0) continue;

            let incWeightsBp: number[];
            if (Array.isArray(inc.partnerShareOverrides) && inc.partnerShareOverrides.length > 0) {
                const overrideMap = new Map<string, number>(inc.partnerShareOverrides.map((o) => [o.contactId, Math.round(Number(o.sharePct ?? 0) * 100)]));
                incWeightsBp = partnersList.map((p) => overrideMap.get(p.contactId) ?? 0);
            } else {
                const incAllocs = incAllocsByIncomeId.get(incId) ?? [];
                const scopedPaise = scopedIncomeWeightMap.get(incId) ?? incReceivedPaise;
                const rawNonOwnerIncWeights = partnersList.map((p) => {
                    if (p.memberType === META_MEMBER_TYPE.OWNER) return 0;
                    const factor = getPartnerScopeFactor(p, incAllocs, scopedPaise, inc.allocationScope);
                    return Math.round(p.incomeSharePct * factor * 100);
                });
                incWeightsBp = resolveWeightsWithOwnerRemainder(rawNonOwnerIncWeights);
            }

            if (incWeightsBp.reduce((sum, w) => sum + w, 0) <= 0) {
                incWeightsBp = resolveWeightsWithOwnerRemainder(partnersList.map((p) => (p.memberType === META_MEMBER_TYPE.OWNER ? 0 : Math.round(p.incomeSharePct * getEffectiveRatio(p) * 100))));
            }

            const distributed = splitIntegerByWeights(incReceivedPaise, incWeightsBp);
            for (let i = 0; i < partnersList.length; i++) {
                const cId = partnersList[i].contactId;
                expectedIncomeByPartner.set(cId, (expectedIncomeByPartner.get(cId) ?? 0) + (distributed[i] ?? 0));
            }
        }

        const partnerLedgers: IPartnerLedgerPosition[] = [];
        const netPositionsPaise: Array<{ contactId: string; name: string; netPaise: number }> = [];

        for (let i = 0; i < partnersList.length; i++) {
            const p = partnersList[i];
            const c = contactMap.get(p.contactId);
            const contactName = c?.name ?? "Partner";
            const paidExp = paidExpensesByPartner.get(p.contactId) ?? 0;
            const expShare = expectedExpensesByPartner.get(p.contactId) ?? 0;
            const recInc = receivedIncomeByPartner.get(p.contactId) ?? 0;
            const incShare = expectedIncomeByPartner.get(p.contactId) ?? 0;

            const netBeforePaise = paidExp - expShare + (incShare - recInc);
            const sPaid = settledPaidMap.get(p.contactId) ?? 0;
            const sRec = settledReceivedMap.get(p.contactId) ?? 0;
            const remainingPaise = netBeforePaise + sPaid - sRec;

            partnerLedgers.push({
                contactId: p.contactId,
                contactName,
                phone: c?.phone ?? null,
                memberType: p.memberType,
                expenseSharePct: p.expenseSharePct,
                incomeSharePct: p.incomeSharePct,
                paidExpenses: fromPaise(paidExp),
                expectedExpenseShare: fromPaise(expShare),
                receivedIncome: fromPaise(recInc),
                expectedIncomeShare: fromPaise(incShare),
                netBeforeSettlement: fromPaise(netBeforePaise),
                settledPaid: fromPaise(sPaid),
                settledReceived: fromPaise(sRec),
                remainingNet: fromPaise(remainingPaise),
            });

            if (remainingPaise !== 0) {
                netPositionsPaise.push({ contactId: p.contactId, name: contactName, netPaise: remainingPaise });
            }
        }

        const debtors = netPositionsPaise.filter((item) => item.netPaise < 0).sort((a, b) => a.netPaise - b.netPaise);
        const creditors = netPositionsPaise.filter((item) => item.netPaise > 0).sort((a, b) => b.netPaise - a.netPaise);

        const transfers: ISettlementTransferSuggestion[] = [];
        let dIdx = 0;
        let cIdx = 0;

        while (dIdx < debtors.length && cIdx < creditors.length) {
            const debtor = debtors[dIdx];
            const creditor = creditors[cIdx];
            const transferPaise = Math.min(-debtor.netPaise, creditor.netPaise);

            if (transferPaise > 0) {
                transfers.push({
                    fromContactId: debtor.contactId,
                    fromName: debtor.name,
                    toContactId: creditor.contactId,
                    toName: creditor.name,
                    amount: fromPaise(transferPaise),
                });
            }

            debtor.netPaise += transferPaise;
            creditor.netPaise -= transferPaise;

            if (debtor.netPaise === 0) dIdx++;
            if (creditor.netPaise === 0) cIdx++;
        }

        return {
            farmId: farm.id,
            farmName: farm.name,
            farmYearId: farmYear.id,
            farmYearLabel: farmYear.label,
            cropId: cleanCropId,
            isSoloFarm: false,
            totals: {
                totalPaidExpenses: fromPaise(totalPaidExpensesPaise),
                totalReceivedIncome: fromPaise(totalReceivedIncomePaise),
                totalSettled: fromPaise(totalSettledPaise),
            },
            partners: partnerLedgers,
            transfers,
        };
    }

    async syncLeaseRentExpense(payload: TSyncLeaseRentPayload, actorUserId: string, isAdmin: boolean): Promise<Expense | null> {
        const farm = await Farm.findByPk(payload.farmId);
        if (!farm || (!isAdmin && farm.userId !== actorUserId)) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, SETTLEMENT_ERROR_MESSAGES.INVALID_FARM);
        }

        const ownerUserId = farm.userId;
        const farmYear = await FarmYear.findByPk(payload.farmYearId);
        if (!farmYear || farmYear.userId !== ownerUserId) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, SETTLEMENT_ERROR_MESSAGES.INVALID_FARM_YEAR);
        }

        const leaseMeta = await UserFarmMetaModel.findOne({
            ownerUserId,
            farmId: farm.id,
            status: META_APPROVAL_STATUS.ACCEPTED,
            memberType: { $ne: META_MEMBER_TYPE.TENANT },
            "leaseDetails.yearlyRent": { $gt: 0 },
            $or: [{ farmYearId: farmYear.id }, { farmYearId: null }],
        }).sort({ farmYearId: -1 });

        if (!leaseMeta?.leaseDetails || Number(leaseMeta.leaseDetails.yearlyRent) <= 0) {
            throw new ApiError(HTTP_STATUS.NOT_FOUND, SETTLEMENT_ERROR_MESSAGES.LEASE_META_NOT_FOUND);
        }

        const crops = await Crop.findAll({
            where: {
                userId: ownerUserId,
                farmId: farm.id,
                farmYearId: farmYear.id,
                ...(payload.cropIds?.length ? { id: { [Op.in]: payload.cropIds } } : {}),
            },
        });

        const hasCrops = crops.length > 0;
        const rentPaise = toPaise(leaseMeta.leaseDetails.yearlyRent);
        const weights = hasCrops ? crops.map((c) => (Number(c.areaValue) > 0 ? Number(c.areaValue) : 1)) : [];
        const splitPaise = hasCrops ? splitIntegerByWeights(rentPaise, weights) : [];
        const splitBps = hasCrops ? splitIntegerByWeights(10000, splitPaise) : [];

        const expenseId = await sequelize.transaction(async (transaction) => {
            const existingExpense = await Expense.findOne({
                where: {
                    userId: ownerUserId,
                    farmYearId: farmYear.id,
                    refType: EXPENSE_REF_TYPE.LEASE,
                    refId: String(leaseMeta._id ?? leaseMeta.id),
                },
                transaction,
                lock: transaction.LOCK.UPDATE,
            });

            const scope = !hasCrops ? EXPENSE_ALLOCATION_SCOPE.GENERAL : crops.length === 1 ? EXPENSE_ALLOCATION_SCOPE.SINGLE_CROP : EXPENSE_ALLOCATION_SCOPE.MULTI_CROP;
            const splitMode = !hasCrops ? EXPENSE_SPLIT_MODE.NONE : crops.length === 1 ? EXPENSE_SPLIT_MODE.FULL : EXPENSE_SPLIT_MODE.PROPORTIONAL_AREA;
            const effectiveDate = toIsoDateOnly(payload.expenseDate ?? leaseMeta.leaseDetails?.startDate ?? farmYear.startDate);

            if (existingExpense) {
                const paidPaise = toPaise(existingExpense.paidAmount);
                if (rentPaise < paidPaise) {
                    throw new ApiError(HTTP_STATUS.BAD_REQUEST, `${EXPENSE_ERROR_MESSAGES.TOTAL_BELOW_PAID} (Paid: ₹${fromPaise(paidPaise)})`);
                }
                const pendingPaise = Math.max(0, rentPaise - paidPaise);

                await existingExpense.update(
                    {
                        farmId: farm.id,
                        expenseDate: effectiveDate,
                        allocationScope: scope,
                        splitMode,
                        contactId: leaseMeta.contactId ?? null,
                        totalAmount: fromPaise(rentPaise),
                        pendingAmount: fromPaise(pendingPaise),
                        paymentStatus: computePaymentStatus(rentPaise, paidPaise),
                        updatedBy: actorUserId,
                    },
                    { transaction },
                );

                await ExpenseAllocation.destroy({ where: { expenseId: existingExpense.id }, transaction });
                if (hasCrops) {
                    await ExpenseAllocation.bulkCreate(
                        crops.map((crop, idx) => ({
                            userId: ownerUserId,
                            expenseId: existingExpense.id,
                            cropId: crop.id,
                            farmId: crop.farmId,
                            farmYearId: crop.farmYearId,
                            allocatedPct: Number((splitBps[idx] / 100).toFixed(2)),
                            allocatedAmount: fromPaise(splitPaise[idx]),
                            areaWeight: crop.areaValue !== null && crop.areaValue !== undefined ? Number(crop.areaValue) : null,
                            createdBy: actorUserId,
                        })),
                        { transaction },
                    );
                }

                return existingExpense.id;
            }

            const created = await Expense.create(
                {
                    userId: ownerUserId,
                    farmYearId: farmYear.id,
                    farmId: farm.id,
                    expenseDate: effectiveDate,
                    kind: EXPENSE_KIND.OTHER,
                    category: EXPENSE_CATEGORY.LAND_RENT,
                    allocationScope: scope,
                    splitMode,
                    contactId: leaseMeta.contactId ?? null,
                    itemName: `Land Rent - ${farm.name}`,
                    totalAmount: fromPaise(rentPaise),
                    paidAmount: 0,
                    pendingAmount: fromPaise(rentPaise),
                    paymentStatus: computePaymentStatus(rentPaise, 0),
                    source: ENTRY_SOURCE.SYSTEM,
                    refType: EXPENSE_REF_TYPE.LEASE,
                    refId: String(leaseMeta._id ?? leaseMeta.id),
                    notes: leaseMeta.leaseDetails?.notes ?? null,
                    createdBy: actorUserId,
                },
                { transaction },
            );

            if (hasCrops) {
                await ExpenseAllocation.bulkCreate(
                    crops.map((crop, idx) => ({
                        userId: ownerUserId,
                        expenseId: created.id,
                        cropId: crop.id,
                        farmId: crop.farmId,
                        farmYearId: crop.farmYearId,
                        allocatedPct: Number((splitBps[idx] / 100).toFixed(2)),
                        allocatedAmount: fromPaise(splitPaise[idx]),
                        areaWeight: crop.areaValue !== null && crop.areaValue !== undefined ? Number(crop.areaValue) : null,
                        createdBy: actorUserId,
                    })),
                    { transaction },
                );
            }

            return created.id;
        });

        const syncedExpense = await Expense.findByPk(expenseId, {
            include: [
                { model: ExpenseAllocation, as: "allocations" },
                { model: Contact, as: "contact" },
            ],
        });

        await this.auditLogService.recordAudit({
            ownerUserId,
            actorUserId,
            entityType: AUDIT_ENTITY_TYPE.EXPENSE,
            entityId: expenseId,
            action: AUDIT_ACTION.UPDATE,
            farmId: farm.id,
            farmYearId: farmYear.id,
            afterData: syncedExpense,
            summary: `Synced lease land rent ₹${fromPaise(rentPaise)} for ${farm.name}`,
        });

        return syncedExpense;
    }
}

export { META_RECORD_TYPE };
