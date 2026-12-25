import { type Includeable, Op, type WhereOptions } from "sequelize";
import { delay, inject, injectable } from "tsyringe";
import { AUDIT_ACTION, AUDIT_ENTITY_TYPE, CONTACT_TYPE, ENTRY_SOURCE, EXPENSE_KIND, EXPENSE_SPLIT_MODE, HTTP_STATUS, PAYMENT_DIRECTION, PAYMENT_MODE, PAYMENT_TARGET_TYPE } from "../../constants/app";
import { ERROR_MESSAGES, EXPENSE_ERROR_MESSAGES } from "../../constants/errorMessages";
import { ApiError } from "../../helpers/apiError";
import { computeExactTotalPaise, resolveCropAllocationPlan, validatePartnerShareOverrides } from "../../helpers/cropAllocationHelper";
import { computePaymentStatus, fromPaise, toPaise } from "../../helpers/moneyHelper";
import { normalizeOptionalString, normalizeToArray, parseSequelizeOrder, resolveAttachmentFields, toIsoDateOnly } from "../../helpers/utils";
import type { IExpenseAttributes } from "../../interfaces";
import { sequelize } from "../../models/psql";
import { Contact } from "../../models/psql/contactModel";
import { Crop } from "../../models/psql/cropModel";
import { ExpenseAllocation } from "../../models/psql/expenseAllocationModel";
import { Expense } from "../../models/psql/expenseModel";
import { Farm } from "../../models/psql/farmModel";
import { FarmYear } from "../../models/psql/farmYearModel";
import { Payment } from "../../models/psql/paymentModel";
import type { TExpenseCreatePayload, TExpenseUpdatePayload } from "../../types";
import type { IAuditLogService } from "../Contracts/IAuditLogService";
import type { IContactService } from "../Contracts/IContactService";
import type { IExpenseService, TExpenseFilterReqData } from "../Contracts/IExpenseService";
import type { IPaymentService } from "../Contracts/IPaymentService";
import type { ISequelizeFilterResult, ISequelizePaginationFindOptions } from "../Contracts/ISequelizeCommonService";
import { AuditLogService } from "./auditLogService";
import { ContactService } from "./contactService";
import { PaymentService } from "./paymentService";
import { SequelizeCommonService } from "./sequelizeCommonService";

@injectable()
export class ExpenseService extends SequelizeCommonService<Expense> implements IExpenseService {
    constructor(
        @inject(delay(() => ContactService))
        private contactService: IContactService,
        @inject(delay(() => PaymentService))
        private paymentService: IPaymentService,
        @inject(delay(() => AuditLogService))
        private auditLogService: IAuditLogService,
    ) {
        super(Expense);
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
        ];
    }

    getFilter(reqData: TExpenseFilterReqData): ISequelizeFilterResult<Expense, IExpenseAttributes> {
        const where: WhereOptions<IExpenseAttributes> = {};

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
        if (reqData.kind !== undefined) {
            Object.assign(where, { kind: { [Op.in]: normalizeToArray(reqData.kind) } });
        }
        if (reqData.category !== undefined) {
            Object.assign(where, { category: { [Op.in]: normalizeToArray(reqData.category) } });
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
        if (reqData.source !== undefined) {
            Object.assign(where, { source: { [Op.in]: normalizeToArray(reqData.source) } });
        }

        if (reqData.startDate !== undefined || reqData.endDate !== undefined) {
            const dateFilter: Record<symbol, string> = {};
            if (reqData.startDate) {
                dateFilter[Op.gte] = toIsoDateOnly(reqData.startDate);
            }
            if (reqData.endDate) {
                dateFilter[Op.lte] = toIsoDateOnly(reqData.endDate);
            }
            Object.assign(where, { expenseDate: dateFilter });
        }

        if (typeof reqData.search === "string" && reqData.search.trim().length > 0) {
            const pattern = `%${reqData.search.trim()}%`;
            Object.assign(where, {
                [Op.or]: [{ itemName: { [Op.iLike]: pattern } }, { notes: { [Op.iLike]: pattern } }],
            });
        }

        const cropIdsFilter = reqData.cropId !== undefined ? normalizeToArray(reqData.cropId).filter((id): id is string => Boolean(id)) : undefined;
        const includeDetails = reqData.includeDetails !== false || Boolean(cropIdsFilter?.length);

        const options: ISequelizePaginationFindOptions<Expense> = {
            order: parseSequelizeOrder(reqData.order, reqData.sort),
            ...(includeDetails ? { include: this.addDocsDetails(cropIdsFilter) } : {}),
            ...(reqData.page !== undefined ? { page: Number(reqData.page) } : {}),
            ...(reqData.limit !== undefined ? { limit: Number(reqData.limit) } : {}),
        };

        return { where, options };
    }

    async createExpense(payload: TExpenseCreatePayload, actorUserId: string, isAdmin: boolean): Promise<Expense | null> {
        const targetOwnerUserId = isAdmin && payload.userId ? payload.userId : actorUserId;
        if (!targetOwnerUserId) {
            throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
        }

        const totalPaise = computeExactTotalPaise(EXPENSE_ERROR_MESSAGES.TOTAL_AMOUNT_REQUIRED, payload.totalAmount, payload.qty, payload.rate);
        const paidPaise = toPaise(payload.paidAmount ?? 0);
        if (paidPaise > totalPaise) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, EXPENSE_ERROR_MESSAGES.PAID_EXCEEDS_TOTAL);
        }
        const pendingPaise = totalPaise - paidPaise;

        const hasContactInput = Boolean(normalizeOptionalString(payload.contactId) || normalizeOptionalString(payload.contactName) || normalizeOptionalString(payload.contactPhone));
        if (payload.kind === EXPENSE_KIND.PURCHASE && pendingPaise > 0 && !hasContactInput) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, EXPENSE_ERROR_MESSAGES.SHOP_REQUIRED_FOR_CREDIT);
        }

        const createdExpense = await sequelize.transaction(async (transaction) => {
            let resolvedContactId: string | null = null;
            if (hasContactInput) {
                const contact = await this.contactService.resolveOrCreateContact({
                    userId: targetOwnerUserId,
                    contactId: payload.contactId,
                    name: payload.contactName,
                    phone: payload.contactPhone,
                    countryCode: payload.contactCountryCode,
                    contactType: payload.contactType ?? (payload.kind === EXPENSE_KIND.PURCHASE ? CONTACT_TYPE.SHOP : CONTACT_TYPE.OTHER),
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
                errorMessages: EXPENSE_ERROR_MESSAGES,
                transaction,
            });

            const validatedShareOverrides =
                payload.partnerShareOverrides !== undefined
                    ? await validatePartnerShareOverrides({
                          overrides: payload.partnerShareOverrides,
                          ownerUserId: targetOwnerUserId,
                          invalidContactMsg: EXPENSE_ERROR_MESSAGES.INVALID_CONTACT,
                          sumMismatchMsg: EXPENSE_ERROR_MESSAGES.SHARE_OVERRIDES_MUST_TOTAL_100,
                          transaction,
                      })
                    : null;

            const attachments = resolveAttachmentFields(payload.attachmentUrls, payload.attachmentUrl);

            const expense = await this.create(
                {
                    userId: targetOwnerUserId,
                    farmYearId: plan.farmYearId,
                    farmId: plan.farmId,
                    expenseDate: toIsoDateOnly(payload.expenseDate),
                    kind: payload.kind,
                    category: payload.category,
                    allocationScope: plan.allocationScope,
                    splitMode: plan.splitMode,
                    contactId: resolvedContactId,
                    itemName: payload.itemName.trim(),
                    qty: payload.qty ?? null,
                    unit: payload.unit ?? null,
                    rate: payload.rate ?? null,
                    totalAmount: fromPaise(totalPaise),
                    paidAmount: 0,
                    pendingAmount: fromPaise(totalPaise),
                    paymentStatus: computePaymentStatus(totalPaise, 0),
                    source: payload.source ?? ENTRY_SOURCE.MANUAL,
                    partnerShareOverrides: validatedShareOverrides,
                    attachmentUrl: attachments?.attachmentUrl ?? null,
                    attachmentUrls: attachments?.attachmentUrls ?? [],
                    notes: normalizeOptionalString(payload.notes) ?? null,
                },
                { transaction, userId: actorUserId },
            );

            if (plan.rows.length > 0) {
                await ExpenseAllocation.bulkCreate(
                    plan.rows.map((row) => ({
                        userId: targetOwnerUserId,
                        expenseId: expense.id,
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
                        targetType: PAYMENT_TARGET_TYPE.EXPENSE,
                        targetId: expense.id,
                        direction: PAYMENT_DIRECTION.OUT,
                        partnerContactId: payload.paidByContactId,
                        amount: fromPaise(paidPaise),
                        paymentDate: toIsoDateOnly(payload.expenseDate),
                        paymentMode: payload.paymentMode ?? PAYMENT_MODE.CASH,
                        referenceNo: payload.paymentReferenceNo,
                    },
                    actorUserId,
                    isAdmin,
                    transaction,
                );
            }

            return expense.id;
        });

        const hydrated = await this.findByPk(createdExpense, { include: this.addDocsDetails() });

        await this.auditLogService.recordAudit({
            ownerUserId: targetOwnerUserId,
            actorUserId,
            entityType: AUDIT_ENTITY_TYPE.EXPENSE,
            entityId: createdExpense,
            action: AUDIT_ACTION.CREATE,
            farmId: hydrated?.farmId ?? null,
            farmYearId: hydrated?.farmYearId ?? null,
            afterData: hydrated,
            summary: `Added expense "${payload.itemName}" of ₹${fromPaise(totalPaise)}`,
        });

        return hydrated;
    }

    async getExpenseById(id: string, requesterUserId: string, isAdmin: boolean, includeDetails = true): Promise<Expense> {
        const record = await this.findByPk(id, includeDetails ? { include: this.addDocsDetails() } : {});
        if (!record) {
            throw new ApiError(HTTP_STATUS.NOT_FOUND, EXPENSE_ERROR_MESSAGES.NOT_FOUND);
        }
        if (!isAdmin && record.userId !== requesterUserId) {
            throw new ApiError(HTTP_STATUS.FORBIDDEN, EXPENSE_ERROR_MESSAGES.FORBIDDEN);
        }
        return record;
    }

    async updateExpense(payload: TExpenseUpdatePayload, actorUserId: string, isAdmin: boolean): Promise<Expense | null> {
        const { existingSnapshot, updatedId } = await sequelize.transaction(async (transaction) => {
            const existing = await this.findByPk(payload.id, { transaction, lock: transaction.LOCK.UPDATE });
            if (!existing) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, EXPENSE_ERROR_MESSAGES.NOT_FOUND);
            }
            if (!isAdmin && existing.userId !== actorUserId) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, EXPENSE_ERROR_MESSAGES.FORBIDDEN);
            }
            if (existing.refType && !isAdmin) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, EXPENSE_ERROR_MESSAGES.SYSTEM_MANAGED_IMMUTABLE);
            }

            const existingWithDetails = await this.findByPk(existing.id, { include: this.addDocsDetails(), transaction });
            const snapshot = existingWithDetails?.toJSON() ?? existing.toJSON();

            const nextQty = payload.qty !== undefined ? payload.qty : existing.qty;
            const nextRate = payload.rate !== undefined ? payload.rate : existing.rate;
            const totalAmountInput = payload.totalAmount !== undefined ? payload.totalAmount : payload.qty !== undefined || payload.rate !== undefined ? undefined : existing.totalAmount;
            const newTotalPaise = computeExactTotalPaise(EXPENSE_ERROR_MESSAGES.TOTAL_AMOUNT_REQUIRED, totalAmountInput, nextQty, nextRate);

            const linkedPayments = await Payment.findAll({
                where: { targetType: PAYMENT_TARGET_TYPE.EXPENSE, targetId: existing.id },
                attributes: ["amount"],
                transaction,
            });
            const actualPaidPaise = linkedPayments.reduce((acc, p) => acc + toPaise(p.amount), 0);
            if (newTotalPaise < actualPaidPaise) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, `${EXPENSE_ERROR_MESSAGES.TOTAL_BELOW_PAID} (Paid: ₹${fromPaise(actualPaidPaise)})`);
            }
            const newPendingPaise = newTotalPaise - actualPaidPaise;

            let nextContactId = existing.contactId;
            const hasInlineContact = Boolean(normalizeOptionalString(payload.contactName) || normalizeOptionalString(payload.contactPhone));
            const nextKind = payload.kind ?? existing.kind;

            if (payload.contactId === null || payload.contactId === "") {
                nextContactId = null;
            } else if (payload.contactId || hasInlineContact) {
                const resolvedContact = await this.contactService.resolveOrCreateContact({
                    userId: existing.userId,
                    contactId: payload.contactId,
                    name: payload.contactName,
                    phone: payload.contactPhone,
                    countryCode: payload.contactCountryCode,
                    contactType: payload.contactType ?? (nextKind === EXPENSE_KIND.PURCHASE ? CONTACT_TYPE.SHOP : CONTACT_TYPE.OTHER),
                    village: payload.contactVillage,
                    actorUserId,
                    transaction,
                });
                nextContactId = resolvedContact.id;
            }

            if (nextKind === EXPENSE_KIND.PURCHASE && newPendingPaise > 0 && !nextContactId) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, EXPENSE_ERROR_MESSAGES.SHOP_REQUIRED_FOR_CREDIT);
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
                const existingAllocations = await ExpenseAllocation.findAll({
                    where: { expenseId: existing.id },
                    transaction,
                });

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
                    errorMessages: EXPENSE_ERROR_MESSAGES,
                    transaction,
                });

                nextFarmYearId = plan.farmYearId;
                nextFarmId = plan.farmId;
                nextScope = plan.allocationScope;
                nextSplitMode = plan.splitMode;

                await ExpenseAllocation.destroy({
                    where: { expenseId: existing.id },
                    transaction,
                });

                if (plan.rows.length > 0) {
                    await ExpenseAllocation.bulkCreate(
                        plan.rows.map((row) => ({
                            userId: existing.userId,
                            expenseId: existing.id,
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

            const nextPartnerShareOverrides =
                payload.partnerShareOverrides !== undefined
                    ? await validatePartnerShareOverrides({
                          overrides: payload.partnerShareOverrides,
                          ownerUserId: existing.userId,
                          invalidContactMsg: EXPENSE_ERROR_MESSAGES.INVALID_CONTACT,
                          sumMismatchMsg: EXPENSE_ERROR_MESSAGES.SHARE_OVERRIDES_MUST_TOTAL_100,
                          transaction,
                      })
                    : undefined;

            await this.update(
                { id: existing.id },
                {
                    farmYearId: nextFarmYearId,
                    farmId: nextFarmId,
                    ...(payload.expenseDate !== undefined ? { expenseDate: toIsoDateOnly(payload.expenseDate) } : {}),
                    kind: nextKind,
                    ...(payload.category !== undefined ? { category: payload.category } : {}),
                    allocationScope: nextScope,
                    splitMode: nextSplitMode,
                    contactId: nextContactId,
                    ...(payload.itemName !== undefined ? { itemName: payload.itemName.trim() } : {}),
                    qty: nextQty,
                    ...(payload.unit !== undefined ? { unit: payload.unit } : {}),
                    rate: nextRate,
                    totalAmount: fromPaise(newTotalPaise),
                    paidAmount: fromPaise(actualPaidPaise),
                    pendingAmount: fromPaise(newPendingPaise),
                    paymentStatus: computePaymentStatus(newTotalPaise, actualPaidPaise),
                    ...(nextPartnerShareOverrides !== undefined ? { partnerShareOverrides: nextPartnerShareOverrides } : {}),
                    ...(resolveAttachmentFields(payload.attachmentUrls, payload.attachmentUrl) ?? {}),
                    ...(payload.notes !== undefined ? { notes: normalizeOptionalString(payload.notes) ?? null } : {}),
                },
                { transaction, userId: actorUserId },
            );

            if (nextContactId !== existing.contactId) {
                await Payment.update(
                    { counterpartyContactId: nextContactId, updatedBy: actorUserId },
                    {
                        where: { targetType: PAYMENT_TARGET_TYPE.EXPENSE, targetId: existing.id },
                        transaction,
                    },
                );
            }

            return { existingSnapshot: snapshot, updatedId: existing.id };
        });

        const hydrated = await this.findByPk(updatedId, { include: this.addDocsDetails() });

        await this.auditLogService.recordAudit({
            ownerUserId: existingSnapshot.userId,
            actorUserId,
            entityType: AUDIT_ENTITY_TYPE.EXPENSE,
            entityId: existingSnapshot.id,
            action: AUDIT_ACTION.UPDATE,
            farmId: hydrated?.farmId ?? existingSnapshot.farmId ?? null,
            farmYearId: hydrated?.farmYearId ?? existingSnapshot.farmYearId ?? null,
            beforeData: existingSnapshot,
            afterData: hydrated,
            summary: `Updated expense "${hydrated?.itemName ?? existingSnapshot.itemName}"`,
        });

        return hydrated;
    }

    async deleteExpense(id: string, actorUserId: string, isAdmin: boolean): Promise<{ deletedCount: number }> {
        const { existingSnapshot, deletedCount } = await sequelize.transaction(async (transaction) => {
            const existing = await this.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
            if (!existing) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, EXPENSE_ERROR_MESSAGES.NOT_FOUND);
            }
            if (!isAdmin && existing.userId !== actorUserId) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, EXPENSE_ERROR_MESSAGES.FORBIDDEN);
            }
            if (existing.refType && !isAdmin) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, EXPENSE_ERROR_MESSAGES.SYSTEM_MANAGED_IMMUTABLE);
            }

            const existingWithDetails = await this.findByPk(existing.id, { include: this.addDocsDetails(), transaction });
            const snapshot = existingWithDetails?.toJSON() ?? existing.toJSON();

            await ExpenseAllocation.update({ deletedBy: actorUserId }, { where: { expenseId: existing.id }, transaction });
            await ExpenseAllocation.destroy({ where: { expenseId: existing.id }, transaction });

            await Payment.update({ deletedBy: actorUserId }, { where: { targetType: PAYMENT_TARGET_TYPE.EXPENSE, targetId: existing.id }, transaction });
            await Payment.destroy({ where: { targetType: PAYMENT_TARGET_TYPE.EXPENSE, targetId: existing.id }, transaction });

            const count = await this.delete({ id: existing.id }, { transaction, userId: actorUserId });

            return { existingSnapshot: snapshot, deletedCount: count };
        });

        if (deletedCount > 0) {
            await this.auditLogService.recordAudit({
                ownerUserId: existingSnapshot.userId,
                actorUserId,
                entityType: AUDIT_ENTITY_TYPE.EXPENSE,
                entityId: existingSnapshot.id,
                action: AUDIT_ACTION.DELETE,
                farmId: existingSnapshot.farmId ?? null,
                farmYearId: existingSnapshot.farmYearId ?? null,
                beforeData: existingSnapshot,
                summary: `Deleted expense "${existingSnapshot.itemName}"`,
            });
        }

        return { deletedCount };
    }
}
