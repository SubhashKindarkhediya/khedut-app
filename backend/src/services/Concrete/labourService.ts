import { type Includeable, Op, type WhereOptions } from "sequelize";
import { delay, inject, injectable } from "tsyringe";
import {
    AUDIT_ACTION,
    AUDIT_ENTITY_TYPE,
    CONTACT_TYPE,
    ENTRY_SOURCE,
    EXPENSE_CATEGORY,
    EXPENSE_KIND,
    EXPENSE_REF_TYPE,
    EXPENSE_SPLIT_MODE,
    HTTP_STATUS,
    ITEM_UNIT,
    PAYMENT_DIRECTION,
    PAYMENT_MODE,
    PAYMENT_TARGET_TYPE,
    WAGE_TYPE,
} from "../../constants/app";
import { ERROR_MESSAGES, LABOUR_ERROR_MESSAGES } from "../../constants/errorMessages";
import { ApiError } from "../../helpers/apiError";
import { resolveCropAllocationPlan, validatePartnerShareOverrides } from "../../helpers/cropAllocationHelper";
import { computePaymentStatus, fromPaise, toPaise } from "../../helpers/moneyHelper";
import { normalizeOptionalString, normalizeToArray, parseSequelizeOrder, toIsoDateOnly } from "../../helpers/utils";
import type { ILabourEntryAttributes } from "../../interfaces";
import { sequelize } from "../../models/psql";
import { Contact } from "../../models/psql/contactModel";
import { Crop } from "../../models/psql/cropModel";
import { ExpenseAllocation } from "../../models/psql/expenseAllocationModel";
import { Expense } from "../../models/psql/expenseModel";
import { Farm } from "../../models/psql/farmModel";
import { FarmYear } from "../../models/psql/farmYearModel";
import { LabourEntry } from "../../models/psql/labourEntryModel";
import { Payment } from "../../models/psql/paymentModel";
import type { TLabourCreatePayload, TLabourUpdatePayload } from "../../types";
import type { IAuditLogService } from "../Contracts/IAuditLogService";
import type { IContactService } from "../Contracts/IContactService";
import type { ILabourService, TLabourFilterReqData } from "../Contracts/ILabourService";
import type { IPaymentService } from "../Contracts/IPaymentService";
import type { ISequelizeFilterResult, ISequelizePaginationFindOptions } from "../Contracts/ISequelizeCommonService";
import { AuditLogService } from "./auditLogService";
import { ContactService } from "./contactService";
import { PaymentService } from "./paymentService";
import { SequelizeCommonService } from "./sequelizeCommonService";

@injectable()
export class LabourService extends SequelizeCommonService<LabourEntry> implements ILabourService {
    constructor(
        @inject(delay(() => ContactService))
        private contactService: IContactService,
        @inject(delay(() => PaymentService))
        private paymentService: IPaymentService,
        @inject(delay(() => AuditLogService))
        private auditLogService: IAuditLogService,
    ) {
        super(LabourEntry);
    }

    addDocsDetails(cropIdsFilter?: string[]): Includeable[] {
        const allocationWhere = cropIdsFilter?.length ? { cropId: { [Op.in]: cropIdsFilter } } : undefined;
        return [
            {
                model: Contact,
                as: "contact",
                attributes: ["id", "name", "phone", "contactType"],
                required: false,
            },
            {
                model: Farm,
                as: "farm",
                attributes: ["id", "name", "landType", "village"],
                required: false,
            },
            {
                model: FarmYear,
                as: "farmYear",
                attributes: ["id", "label", "isCurrent", "status"],
                required: false,
            },
            {
                model: Expense,
                as: "expense",
                attributes: ["id", "allocationScope", "splitMode", "totalAmount", "paidAmount", "pendingAmount", "paymentStatus"],
                ...(allocationWhere ? { required: true } : { required: false }),
                include: [
                    {
                        model: ExpenseAllocation,
                        as: "allocations",
                        ...(allocationWhere ? { where: allocationWhere, required: true } : { required: false }),
                        include: [
                            {
                                model: Crop,
                                as: "crop",
                                attributes: ["id", "cropCode", "cropName", "seasonType", "areaValue", "areaUnit", "farmId"],
                                required: false,
                            },
                        ],
                    },
                    {
                        model: Payment,
                        as: "payments",
                        required: false,
                        include: [
                            {
                                model: Contact,
                                as: "partnerContact",
                                attributes: ["id", "name", "phone", "isSelf"],
                                required: false,
                            },
                        ],
                    },
                ],
            },
            {
                model: Payment,
                as: "payments",
                required: false,
                include: [
                    {
                        model: Contact,
                        as: "partnerContact",
                        attributes: ["id", "name", "phone", "isSelf"],
                        required: false,
                    },
                ],
            },
        ];
    }

    getFilter(reqData: TLabourFilterReqData): ISequelizeFilterResult<LabourEntry, ILabourEntryAttributes> {
        const where: WhereOptions<ILabourEntryAttributes> = {};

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
        if (reqData.wageType !== undefined) {
            Object.assign(where, { wageType: { [Op.in]: normalizeToArray(reqData.wageType) } });
        }
        if (reqData.allocationScope !== undefined) {
            Object.assign(where, { allocationScope: { [Op.in]: normalizeToArray(reqData.allocationScope) } });
        }
        if (reqData.splitMode !== undefined) {
            Object.assign(where, { splitMode: { [Op.in]: normalizeToArray(reqData.splitMode) } });
        }
        if (reqData.contactId !== undefined) {
            Object.assign(where, { contactId: { [Op.in]: normalizeToArray(reqData.contactId) } });
        }
        if (reqData.paymentStatus !== undefined) {
            Object.assign(where, { paymentStatus: { [Op.in]: normalizeToArray(reqData.paymentStatus) } });
        }

        if (reqData.startDate !== undefined || reqData.endDate !== undefined) {
            const dateFilter: Record<symbol, string> = {};
            if (reqData.startDate) {
                dateFilter[Op.gte] = toIsoDateOnly(reqData.startDate);
            }
            if (reqData.endDate) {
                dateFilter[Op.lte] = toIsoDateOnly(reqData.endDate);
            }
            Object.assign(where, { workDate: dateFilter });
        }

        if (typeof reqData.search === "string" && reqData.search.trim().length > 0) {
            const pattern = `%${reqData.search.trim()}%`;
            Object.assign(where, {
                [Op.or]: [{ workTitle: { [Op.iLike]: pattern } }, { notes: { [Op.iLike]: pattern } }],
            });
        }

        const cropIdsFilter = reqData.cropId !== undefined ? normalizeToArray(reqData.cropId).filter((id): id is string => Boolean(id)) : undefined;
        const includeDetails = reqData.includeDetails !== false || Boolean(cropIdsFilter?.length);

        const options: ISequelizePaginationFindOptions<LabourEntry> = {
            order: parseSequelizeOrder(reqData.order, reqData.sort),
            ...(includeDetails ? { include: this.addDocsDetails(cropIdsFilter) } : {}),
            ...(reqData.page !== undefined ? { page: Number(reqData.page) } : {}),
            ...(reqData.limit !== undefined ? { limit: Number(reqData.limit) } : {}),
        };

        return { where, options };
    }

    private computeEffectiveManDays(workerCount?: number | null, days?: number | string | null, halfDayWorkerCount?: number | null, halfDayCount?: number | string | null): number {
        const fullWorkers = Math.max(0, Number(workerCount ?? 0));
        const fullDays = days !== undefined && days !== null && Number(days) > 0 ? Number(days) : fullWorkers > 0 ? 1 : 0;
        const halfWorkers = Math.max(0, Number(halfDayWorkerCount ?? 0));
        const halfDays = halfDayCount !== undefined && halfDayCount !== null && Number(halfDayCount) > 0 ? Number(halfDayCount) : halfWorkers > 0 ? 1 : 0;
        return Number((fullWorkers * fullDays + halfWorkers * halfDays * 0.5).toFixed(3));
    }

    private computeLabourTotalPaise(
        totalAmount?: number | string | null,
        workerCount?: number | null,
        days?: number | string | null,
        rate?: number | string | null,
        halfDayWorkerCount?: number | null,
        halfDayCount?: number | string | null,
    ): number {
        if (totalAmount !== undefined && totalAmount !== null) {
            const paise = toPaise(totalAmount);
            if (paise <= 0) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, LABOUR_ERROR_MESSAGES.TOTAL_AMOUNT_REQUIRED);
            }
            return paise;
        }

        if (rate !== undefined && rate !== null) {
            const manDays = this.computeEffectiveManDays(workerCount, days, halfDayWorkerCount, halfDayCount);
            const computed = toPaise(manDays * Number(rate));
            if (computed <= 0) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, LABOUR_ERROR_MESSAGES.TOTAL_AMOUNT_REQUIRED);
            }
            return computed;
        }

        throw new ApiError(HTTP_STATUS.BAD_REQUEST, LABOUR_ERROR_MESSAGES.TOTAL_AMOUNT_REQUIRED);
    }

    async createLabour(payload: TLabourCreatePayload, actorUserId: string, isAdmin: boolean): Promise<LabourEntry | null> {
        const targetOwnerUserId = isAdmin && payload.userId ? payload.userId : actorUserId;
        if (!targetOwnerUserId) {
            throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
        }

        const halfDayWorkerCount = Math.max(0, Number(payload.halfDayWorkerCount ?? 0));
        const halfDayCount = halfDayWorkerCount > 0 ? (payload.halfDayCount !== undefined && payload.halfDayCount !== null && Number(payload.halfDayCount) > 0 ? Number(payload.halfDayCount) : 1) : 0;
        const workerCount = payload.workerCount !== undefined ? Math.max(0, Number(payload.workerCount)) : halfDayWorkerCount > 0 ? 0 : 1;
        const totalPaise = this.computeLabourTotalPaise(payload.totalAmount, workerCount, payload.days, payload.rate, halfDayWorkerCount, halfDayCount);
        const paidPaise = toPaise(payload.paidAmount ?? 0);
        if (paidPaise > totalPaise) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, LABOUR_ERROR_MESSAGES.PAID_EXCEEDS_TOTAL);
        }
        const pendingPaise = totalPaise - paidPaise;

        const hasContactInput = Boolean(normalizeOptionalString(payload.contactId) || normalizeOptionalString(payload.contactName) || normalizeOptionalString(payload.contactPhone));
        if (pendingPaise > 0 && !hasContactInput) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, LABOUR_ERROR_MESSAGES.WORKER_REQUIRED_FOR_CREDIT);
        }

        const createdLabourId = await sequelize.transaction(async (transaction) => {
            let resolvedContactId: string | null = null;
            if (hasContactInput) {
                const contact = await this.contactService.resolveOrCreateContact({
                    userId: targetOwnerUserId,
                    contactId: payload.contactId,
                    name: payload.contactName,
                    phone: payload.contactPhone,
                    countryCode: payload.contactCountryCode,
                    contactType: payload.contactType ?? CONTACT_TYPE.WORKER,
                    village: payload.contactVillage,
                    actorUserId,
                    transaction,
                });
                resolvedContactId = contact.id;
            }

            const plan = await resolveCropAllocationPlan({
                ownerUserId: targetOwnerUserId,
                requestedFarmYearId: payload.farmYearId,
                requestedFarmId: payload.farmId,
                requestedScope: payload.allocationScope,
                requestedSplitMode: payload.splitMode,
                cropIds: payload.cropIds,
                allocations: payload.allocations,
                totalPaise,
                errorMessages: LABOUR_ERROR_MESSAGES,
                transaction,
            });

            const validatedShareOverrides =
                payload.partnerShareOverrides !== undefined
                    ? await validatePartnerShareOverrides({
                          overrides: payload.partnerShareOverrides,
                          ownerUserId: targetOwnerUserId,
                          invalidContactMsg: LABOUR_ERROR_MESSAGES.INVALID_CONTACT,
                          sumMismatchMsg: LABOUR_ERROR_MESSAGES.SHARE_OVERRIDES_MUST_TOTAL_100,
                          transaction,
                      })
                    : null;

            const labour = await this.create(
                {
                    userId: targetOwnerUserId,
                    farmYearId: plan.farmYearId,
                    farmId: plan.farmId,
                    contactId: resolvedContactId,
                    workDate: toIsoDateOnly(payload.workDate),
                    workTitle: payload.workTitle.trim(),
                    wageType: payload.wageType ?? WAGE_TYPE.DAILY,
                    workerCount,
                    days: payload.days ?? null,
                    halfDayWorkerCount,
                    halfDayCount: halfDayWorkerCount > 0 ? halfDayCount : 0,
                    rate: payload.rate ?? null,
                    totalAmount: fromPaise(totalPaise),
                    paidAmount: 0,
                    pendingAmount: fromPaise(totalPaise),
                    paymentStatus: computePaymentStatus(totalPaise, 0),
                    allocationScope: plan.allocationScope,
                    splitMode: plan.splitMode,
                    partnerShareOverrides: validatedShareOverrides,
                    notes: normalizeOptionalString(payload.notes) ?? null,
                },
                { transaction, userId: actorUserId },
            );

            const linkedExpense = await Expense.create(
                {
                    userId: targetOwnerUserId,
                    farmYearId: plan.farmYearId,
                    farmId: plan.farmId,
                    expenseDate: toIsoDateOnly(payload.workDate),
                    kind: EXPENSE_KIND.OTHER,
                    category: EXPENSE_CATEGORY.LABOUR,
                    allocationScope: plan.allocationScope,
                    splitMode: plan.splitMode,
                    contactId: resolvedContactId,
                    itemName: payload.workTitle.trim(),
                    qty: (() => {
                        const manDays = this.computeEffectiveManDays(workerCount, payload.days, halfDayWorkerCount, halfDayCount);
                        return manDays > 0 ? manDays : Math.max(1, workerCount + halfDayWorkerCount);
                    })(),
                    unit: ITEM_UNIT.DAY,
                    rate: payload.rate ?? null,
                    totalAmount: fromPaise(totalPaise),
                    paidAmount: 0,
                    pendingAmount: fromPaise(totalPaise),
                    paymentStatus: computePaymentStatus(totalPaise, 0),
                    source: ENTRY_SOURCE.SYSTEM,
                    refType: EXPENSE_REF_TYPE.LABOUR,
                    refId: labour.id,
                    partnerShareOverrides: validatedShareOverrides,
                    notes: normalizeOptionalString(payload.notes) ?? null,
                    createdBy: actorUserId,
                },
                { transaction },
            );

            await this.update({ id: labour.id }, { expenseId: linkedExpense.id }, { transaction, userId: actorUserId });

            if (plan.rows.length > 0) {
                await ExpenseAllocation.bulkCreate(
                    plan.rows.map((row) => ({
                        userId: targetOwnerUserId,
                        expenseId: linkedExpense.id,
                        cropId: row.cropId,
                        farmId: row.farmId,
                        farmYearId: row.farmYearId,
                        allocatedPct: row.allocatedPct,
                        allocatedAmount: row.allocatedAmount,
                        areaWeight: row.areaWeight,
                        createdBy: actorUserId,
                    })),
                    { transaction },
                );
            }

            if (paidPaise > 0) {
                await this.paymentService.recordPayment(
                    {
                        targetType: PAYMENT_TARGET_TYPE.LABOUR_ENTRY,
                        targetId: labour.id,
                        direction: PAYMENT_DIRECTION.OUT,
                        partnerContactId: payload.paidByContactId,
                        amount: fromPaise(paidPaise),
                        paymentDate: toIsoDateOnly(payload.workDate),
                        paymentMode: payload.paymentMode ?? PAYMENT_MODE.CASH,
                        referenceNo: payload.paymentReferenceNo,
                    },
                    actorUserId,
                    isAdmin,
                    transaction,
                );
            }

            return labour.id;
        });

        const hydrated = await this.findByPk(createdLabourId, { include: this.addDocsDetails() });

        await this.auditLogService.recordAudit({
            ownerUserId: targetOwnerUserId,
            actorUserId,
            entityType: AUDIT_ENTITY_TYPE.LABOUR,
            entityId: createdLabourId,
            action: AUDIT_ACTION.CREATE,
            farmId: hydrated?.farmId ?? null,
            farmYearId: hydrated?.farmYearId ?? null,
            afterData: hydrated,
            summary: `Added labour "${payload.workTitle}" of ₹${fromPaise(totalPaise)}`,
        });

        return hydrated;
    }

    async getLabourById(id: string, requesterUserId: string, isAdmin: boolean, includeDetails = true): Promise<LabourEntry> {
        const record = await this.findByPk(id, includeDetails ? { include: this.addDocsDetails() } : {});
        if (!record) {
            throw new ApiError(HTTP_STATUS.NOT_FOUND, LABOUR_ERROR_MESSAGES.NOT_FOUND);
        }
        if (!isAdmin && record.userId !== requesterUserId) {
            throw new ApiError(HTTP_STATUS.FORBIDDEN, LABOUR_ERROR_MESSAGES.FORBIDDEN);
        }
        return record;
    }

    async updateLabour(payload: TLabourUpdatePayload, actorUserId: string, isAdmin: boolean): Promise<LabourEntry | null> {
        const { existingSnapshot, updatedId } = await sequelize.transaction(async (transaction) => {
            const existing = await this.findByPk(payload.id, { transaction, lock: transaction.LOCK.UPDATE });
            if (!existing) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, LABOUR_ERROR_MESSAGES.NOT_FOUND);
            }
            if (!isAdmin && existing.userId !== actorUserId) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, LABOUR_ERROR_MESSAGES.FORBIDDEN);
            }

            const existingWithDetails = await this.findByPk(existing.id, { include: this.addDocsDetails(), transaction });
            const snapshot = existingWithDetails?.toJSON() ?? existing.toJSON();

            const nextWorkerCount = payload.workerCount !== undefined ? Math.max(0, Number(payload.workerCount)) : existing.workerCount;
            const nextDays = payload.days !== undefined ? payload.days : existing.days;
            const nextHalfDayWorkerCount = payload.halfDayWorkerCount !== undefined ? Math.max(0, Number(payload.halfDayWorkerCount)) : existing.halfDayWorkerCount;
            const nextHalfDayCount =
                nextHalfDayWorkerCount > 0
                    ? payload.halfDayCount !== undefined
                        ? payload.halfDayCount !== null && Number(payload.halfDayCount) > 0
                            ? Number(payload.halfDayCount)
                            : 1
                        : existing.halfDayCount !== null && Number(existing.halfDayCount) > 0
                          ? Number(existing.halfDayCount)
                          : 1
                    : 0;
            const nextRate = payload.rate !== undefined ? payload.rate : existing.rate;
            const totalAmountInput =
                payload.totalAmount !== undefined
                    ? payload.totalAmount
                    : payload.workerCount !== undefined || payload.days !== undefined || payload.halfDayWorkerCount !== undefined || payload.halfDayCount !== undefined || payload.rate !== undefined
                      ? undefined
                      : existing.totalAmount;

            const newTotalPaise = this.computeLabourTotalPaise(totalAmountInput, nextWorkerCount, nextDays, nextRate, nextHalfDayWorkerCount, nextHalfDayCount);

            const paymentFilters: WhereOptions[] = [{ targetType: PAYMENT_TARGET_TYPE.LABOUR_ENTRY, targetId: existing.id }];
            if (existing.expenseId) {
                paymentFilters.push({ targetType: PAYMENT_TARGET_TYPE.EXPENSE, targetId: existing.expenseId });
            }
            const linkedPayments = await Payment.findAll({
                where: { [Op.or]: paymentFilters },
                attributes: ["amount"],
                transaction,
            });
            const actualPaidPaise = linkedPayments.reduce((acc, p) => acc + toPaise(p.amount), 0);

            if (newTotalPaise < actualPaidPaise) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, `${LABOUR_ERROR_MESSAGES.TOTAL_BELOW_PAID} (Paid: ₹${fromPaise(actualPaidPaise)})`);
            }
            const newPendingPaise = newTotalPaise - actualPaidPaise;

            let nextContactId = existing.contactId;
            const hasInlineContact = Boolean(normalizeOptionalString(payload.contactName) || normalizeOptionalString(payload.contactPhone));

            if (payload.contactId === null || payload.contactId === "") {
                nextContactId = null;
            } else if (payload.contactId || hasInlineContact) {
                const resolvedContact = await this.contactService.resolveOrCreateContact({
                    userId: existing.userId,
                    contactId: payload.contactId,
                    name: payload.contactName,
                    phone: payload.contactPhone,
                    countryCode: payload.contactCountryCode,
                    contactType: payload.contactType ?? CONTACT_TYPE.WORKER,
                    village: payload.contactVillage,
                    actorUserId,
                    transaction,
                });
                nextContactId = resolvedContact.id;
            }

            if (newPendingPaise > 0 && !nextContactId) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, LABOUR_ERROR_MESSAGES.WORKER_REQUIRED_FOR_CREDIT);
            }

            const shouldReallocate =
                payload.cropIds !== undefined ||
                payload.allocations !== undefined ||
                payload.allocationScope !== undefined ||
                payload.splitMode !== undefined ||
                newTotalPaise !== toPaise(existing.totalAmount) ||
                payload.farmYearId !== undefined ||
                payload.farmId !== undefined;

            let nextFarmYearId = existing.farmYearId;
            let nextFarmId = existing.farmId;
            let nextScope = existing.allocationScope;
            let nextSplitMode = existing.splitMode;

            if (shouldReallocate) {
                const existingAllocations = existing.expenseId
                    ? await ExpenseAllocation.findAll({
                          where: { expenseId: existing.expenseId },
                          transaction,
                      })
                    : [];

                const effectiveCropIds = payload.cropIds ?? (payload.allocations ? undefined : existingAllocations.map((a) => a.cropId));
                const plan = await resolveCropAllocationPlan({
                    ownerUserId: existing.userId,
                    requestedFarmYearId: payload.farmYearId ?? existing.farmYearId,
                    requestedFarmId: payload.farmId !== undefined ? payload.farmId : existing.farmId,
                    requestedScope: payload.allocationScope ?? (payload.cropIds || payload.allocations ? undefined : existing.allocationScope),
                    requestedSplitMode: payload.splitMode ?? (payload.allocations ? EXPENSE_SPLIT_MODE.CUSTOM : existing.splitMode),
                    cropIds: effectiveCropIds,
                    allocations: payload.allocations,
                    totalPaise: newTotalPaise,
                    errorMessages: LABOUR_ERROR_MESSAGES,
                    transaction,
                });

                nextFarmYearId = plan.farmYearId;
                nextFarmId = plan.farmId;
                nextScope = plan.allocationScope;
                nextSplitMode = plan.splitMode;

                if (existing.expenseId) {
                    await ExpenseAllocation.destroy({
                        where: { expenseId: existing.expenseId },
                        transaction,
                    });

                    if (plan.rows.length > 0) {
                        await ExpenseAllocation.bulkCreate(
                            plan.rows.map((row) => ({
                                userId: existing.userId,
                                expenseId: existing.expenseId as string,
                                cropId: row.cropId,
                                farmId: row.farmId,
                                farmYearId: row.farmYearId,
                                allocatedPct: row.allocatedPct,
                                allocatedAmount: row.allocatedAmount,
                                areaWeight: row.areaWeight,
                                createdBy: actorUserId,
                            })),
                            { transaction },
                        );
                    }
                }
            }

            const paymentStatus = computePaymentStatus(newTotalPaise, actualPaidPaise);
            const nextWorkDate = payload.workDate !== undefined ? toIsoDateOnly(payload.workDate) : existing.workDate;
            const nextWorkTitle = payload.workTitle !== undefined ? payload.workTitle.trim() : existing.workTitle;
            const nextNotes = payload.notes !== undefined ? (normalizeOptionalString(payload.notes) ?? null) : existing.notes;

            const nextPartnerShareOverrides =
                payload.partnerShareOverrides !== undefined
                    ? await validatePartnerShareOverrides({
                          overrides: payload.partnerShareOverrides,
                          ownerUserId: existing.userId,
                          invalidContactMsg: LABOUR_ERROR_MESSAGES.INVALID_CONTACT,
                          sumMismatchMsg: LABOUR_ERROR_MESSAGES.SHARE_OVERRIDES_MUST_TOTAL_100,
                          transaction,
                      })
                    : undefined;

            await this.update(
                { id: existing.id },
                {
                    farmYearId: nextFarmYearId,
                    farmId: nextFarmId,
                    contactId: nextContactId,
                    workDate: nextWorkDate,
                    workTitle: nextWorkTitle,
                    ...(payload.wageType !== undefined ? { wageType: payload.wageType } : {}),
                    workerCount: nextWorkerCount,
                    days: nextDays,
                    halfDayWorkerCount: nextHalfDayWorkerCount,
                    halfDayCount: nextHalfDayCount,
                    rate: nextRate,
                    totalAmount: fromPaise(newTotalPaise),
                    paidAmount: fromPaise(actualPaidPaise),
                    pendingAmount: fromPaise(newPendingPaise),
                    paymentStatus,
                    allocationScope: nextScope,
                    splitMode: nextSplitMode,
                    ...(nextPartnerShareOverrides !== undefined ? { partnerShareOverrides: nextPartnerShareOverrides } : {}),
                    notes: nextNotes,
                },
                { transaction, userId: actorUserId },
            );

            if (existing.expenseId) {
                await Expense.update(
                    {
                        farmYearId: nextFarmYearId,
                        farmId: nextFarmId,
                        expenseDate: nextWorkDate,
                        allocationScope: nextScope,
                        splitMode: nextSplitMode,
                        contactId: nextContactId,
                        itemName: nextWorkTitle,
                        qty: (() => {
                            const manDays = this.computeEffectiveManDays(nextWorkerCount, nextDays, nextHalfDayWorkerCount, nextHalfDayCount);
                            return manDays > 0 ? manDays : Math.max(1, nextWorkerCount + nextHalfDayWorkerCount);
                        })(),
                        rate: nextRate,
                        totalAmount: fromPaise(newTotalPaise),
                        paidAmount: fromPaise(actualPaidPaise),
                        pendingAmount: fromPaise(newPendingPaise),
                        paymentStatus,
                        ...(nextPartnerShareOverrides !== undefined ? { partnerShareOverrides: nextPartnerShareOverrides } : {}),
                        notes: nextNotes,
                        updatedBy: actorUserId,
                    },
                    { where: { id: existing.expenseId }, transaction },
                );
            }

            if (nextContactId !== existing.contactId) {
                await Payment.update({ counterpartyContactId: nextContactId, updatedBy: actorUserId }, { where: { [Op.or]: paymentFilters }, transaction });
            }

            return { existingSnapshot: snapshot, updatedId: existing.id };
        });

        const hydrated = await this.findByPk(updatedId, { include: this.addDocsDetails() });

        await this.auditLogService.recordAudit({
            ownerUserId: existingSnapshot.userId,
            actorUserId,
            entityType: AUDIT_ENTITY_TYPE.LABOUR,
            entityId: existingSnapshot.id,
            action: AUDIT_ACTION.UPDATE,
            farmId: hydrated?.farmId ?? existingSnapshot.farmId ?? null,
            farmYearId: hydrated?.farmYearId ?? existingSnapshot.farmYearId ?? null,
            beforeData: existingSnapshot,
            afterData: hydrated,
            summary: `Updated labour "${hydrated?.workTitle ?? existingSnapshot.workTitle}"`,
        });

        return hydrated;
    }

    async deleteLabour(id: string, actorUserId: string, isAdmin: boolean): Promise<{ deletedCount: number }> {
        const { existingSnapshot, deletedCount } = await sequelize.transaction(async (transaction) => {
            const existing = await this.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
            if (!existing) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, LABOUR_ERROR_MESSAGES.NOT_FOUND);
            }
            if (!isAdmin && existing.userId !== actorUserId) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, LABOUR_ERROR_MESSAGES.FORBIDDEN);
            }

            const existingWithDetails = await this.findByPk(existing.id, { include: this.addDocsDetails(), transaction });
            const snapshot = existingWithDetails?.toJSON() ?? existing.toJSON();

            const paymentFilters: WhereOptions[] = [{ targetType: PAYMENT_TARGET_TYPE.LABOUR_ENTRY, targetId: existing.id }];
            if (existing.expenseId) {
                paymentFilters.push({ targetType: PAYMENT_TARGET_TYPE.EXPENSE, targetId: existing.expenseId });
            }

            await Payment.update({ deletedBy: actorUserId }, { where: { [Op.or]: paymentFilters }, transaction });
            await Payment.destroy({ where: { [Op.or]: paymentFilters }, transaction });

            if (existing.expenseId) {
                await ExpenseAllocation.update({ deletedBy: actorUserId }, { where: { expenseId: existing.expenseId }, transaction });
                await ExpenseAllocation.destroy({ where: { expenseId: existing.expenseId }, transaction });

                await Expense.update({ deletedBy: actorUserId }, { where: { id: existing.expenseId }, transaction });
                await Expense.destroy({ where: { id: existing.expenseId }, transaction });
            }

            const count = await this.delete({ id: existing.id }, { transaction, userId: actorUserId });

            return { existingSnapshot: snapshot, deletedCount: count };
        });

        if (deletedCount > 0) {
            await this.auditLogService.recordAudit({
                ownerUserId: existingSnapshot.userId,
                actorUserId,
                entityType: AUDIT_ENTITY_TYPE.LABOUR,
                entityId: existingSnapshot.id,
                action: AUDIT_ACTION.DELETE,
                farmId: existingSnapshot.farmId ?? null,
                farmYearId: existingSnapshot.farmYearId ?? null,
                beforeData: existingSnapshot,
                summary: `Deleted labour "${existingSnapshot.workTitle}"`,
            });
        }

        return { deletedCount };
    }
}
