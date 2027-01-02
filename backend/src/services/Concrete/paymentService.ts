import { type Includeable, Op, type Transaction, type WhereOptions } from "sequelize";
import { delay, inject, injectable } from "tsyringe";
import { AUDIT_ACTION, AUDIT_ENTITY_TYPE, EXPENSE_REF_TYPE, HTTP_STATUS, PAYMENT_DIRECTION, PAYMENT_MODE, PAYMENT_TARGET_TYPE } from "../../constants/app";
import { ERROR_MESSAGES, PAYMENT_ERROR_MESSAGES } from "../../constants/errorMessages";
import { ApiError } from "../../helpers/apiError";
import { computePaymentStatus, fromPaise, toPaise } from "../../helpers/moneyHelper";
import { normalizeOptionalString, normalizeToArray, parseSequelizeOrder, toIsoDateOnly } from "../../helpers/utils";
import type { IPaymentAttributes } from "../../interfaces";
import { sequelize } from "../../models/psql";
import { Contact } from "../../models/psql/contactModel";
import { EquipmentExpense } from "../../models/psql/equipmentExpenseModel";
import { EquipmentRental } from "../../models/psql/equipmentRentalModel";
import { Expense } from "../../models/psql/expenseModel";
import { FarmYear } from "../../models/psql/farmYearModel";
import { Income } from "../../models/psql/incomeModel";
import { LabourEntry } from "../../models/psql/labourEntryModel";
import { Payment } from "../../models/psql/paymentModel";
import type { TPaymentCreatePayload, TPaymentUpdatePayload } from "../../types";
import type { IAuditLogService } from "../Contracts/IAuditLogService";
import type { IContactService } from "../Contracts/IContactService";
import type { IPaymentService, TPaymentFilterReqData } from "../Contracts/IPaymentService";
import type { ISequelizeFilterResult, ISequelizePaginationFindOptions } from "../Contracts/ISequelizeCommonService";
import { AuditLogService } from "./auditLogService";
import { ContactService } from "./contactService";
import { SequelizeCommonService } from "./sequelizeCommonService";

@injectable()
export class PaymentService extends SequelizeCommonService<Payment> implements IPaymentService {
    constructor(
        @inject(delay(() => ContactService))
        private contactService: IContactService,
        @inject(delay(() => AuditLogService))
        private auditLogService: IAuditLogService,
    ) {
        super(Payment);
    }

    private addDocsDetails(): Includeable[] {
        return [
            {
                model: Contact,
                as: "partnerContact",
                attributes: ["id", "name", "phone", "isSelf"],
                required: false,
            },
            {
                model: Contact,
                as: "counterpartyContact",
                attributes: ["id", "name", "phone", "contactType"],
                required: false,
            },
            {
                model: FarmYear,
                as: "farmYear",
                attributes: ["id", "label"],
                required: false,
            },
        ];
    }

    getFilter(reqData: TPaymentFilterReqData): ISequelizeFilterResult<Payment, IPaymentAttributes> {
        const where: WhereOptions<IPaymentAttributes> = {};

        if (reqData.id !== undefined) {
            Object.assign(where, { id: { [Op.in]: normalizeToArray(reqData.id) } });
        }
        if (reqData.userId !== undefined) {
            Object.assign(where, { userId: { [Op.in]: normalizeToArray(reqData.userId) } });
        }
        if (reqData.farmYearId !== undefined) {
            Object.assign(where, { farmYearId: { [Op.in]: normalizeToArray(reqData.farmYearId) } });
        }
        if (reqData.direction !== undefined) {
            Object.assign(where, { direction: reqData.direction });
        }
        if (reqData.targetType !== undefined) {
            Object.assign(where, { targetType: { [Op.in]: normalizeToArray(reqData.targetType) } });
        }
        if (reqData.targetId !== undefined) {
            Object.assign(where, { targetId: { [Op.in]: normalizeToArray(reqData.targetId) } });
        }
        if (reqData.partnerContactId !== undefined) {
            Object.assign(where, { partnerContactId: { [Op.in]: normalizeToArray(reqData.partnerContactId) } });
        }
        if (reqData.counterpartyContactId !== undefined) {
            Object.assign(where, { counterpartyContactId: { [Op.in]: normalizeToArray(reqData.counterpartyContactId) } });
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
            Object.assign(where, { paymentDate: dateFilter });
        }

        if (typeof reqData.search === "string" && reqData.search.trim().length > 0) {
            const pattern = `%${reqData.search.trim()}%`;
            Object.assign(where, {
                [Op.or]: [{ referenceNo: { [Op.iLike]: pattern } }, { notes: { [Op.iLike]: pattern } }],
            });
        }

        const options: ISequelizePaginationFindOptions<Payment> = {
            order: parseSequelizeOrder(reqData.order, reqData.sort),
            include: this.addDocsDetails(),
            ...(reqData.page !== undefined ? { page: Number(reqData.page) } : {}),
            ...(reqData.limit !== undefined ? { limit: Number(reqData.limit) } : {}),
        };

        return { where, options };
    }

    private async lockAndLoadTarget(
        targetType: PAYMENT_TARGET_TYPE,
        targetId: string,
        expectedUserId: string | undefined,
        transaction: Transaction,
    ): Promise<{
        ownerUserId: string;
        farmYearId: string | null;
        farmId: string | null;
        totalPaise: number;
        unbounded?: boolean;
        counterpartyContactId: string | null;
        expectedDirection: PAYMENT_DIRECTION;
        linkedExpenseId?: string | null;
        linkedLabourId?: string | null;
    }> {
        if (targetType === PAYMENT_TARGET_TYPE.EXPENSE) {
            const expense = await Expense.findByPk(targetId, {
                transaction,
                lock: transaction.LOCK.UPDATE,
            });
            if (!expense || (expectedUserId && expense.userId !== expectedUserId)) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, PAYMENT_ERROR_MESSAGES.TARGET_NOT_FOUND);
            }

            let linkedLabourId: string | null = null;
            if (expense.refType === EXPENSE_REF_TYPE.LABOUR && expense.refId) {
                const labour = await LabourEntry.findByPk(expense.refId, {
                    transaction,
                    lock: transaction.LOCK.UPDATE,
                });
                linkedLabourId = labour?.id ?? null;
            }

            return {
                ownerUserId: expense.userId,
                farmYearId: expense.farmYearId ?? null,
                farmId: expense.farmId ?? null,
                totalPaise: toPaise(expense.totalAmount),
                counterpartyContactId: expense.contactId ?? null,
                expectedDirection: PAYMENT_DIRECTION.OUT,
                linkedExpenseId: expense.id,
                linkedLabourId,
            };
        }

        if (targetType === PAYMENT_TARGET_TYPE.INCOME) {
            const income = await Income.findByPk(targetId, {
                transaction,
                lock: transaction.LOCK.UPDATE,
            });
            if (!income || (expectedUserId && income.userId !== expectedUserId)) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, PAYMENT_ERROR_MESSAGES.TARGET_NOT_FOUND);
            }
            return {
                ownerUserId: income.userId,
                farmYearId: income.farmYearId ?? null,
                farmId: income.farmId ?? null,
                totalPaise: toPaise(income.totalAmount),
                counterpartyContactId: income.contactId ?? null,
                expectedDirection: PAYMENT_DIRECTION.IN,
            };
        }

        if (targetType === PAYMENT_TARGET_TYPE.LABOUR_ENTRY) {
            const labour = await LabourEntry.findByPk(targetId, {
                transaction,
                lock: transaction.LOCK.UPDATE,
            });
            if (!labour || (expectedUserId && labour.userId !== expectedUserId)) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, PAYMENT_ERROR_MESSAGES.TARGET_NOT_FOUND);
            }

            if (labour.expenseId) {
                await Expense.findByPk(labour.expenseId, {
                    transaction,
                    lock: transaction.LOCK.UPDATE,
                });
            }

            return {
                ownerUserId: labour.userId,
                farmYearId: labour.farmYearId ?? null,
                farmId: labour.farmId ?? null,
                totalPaise: toPaise(labour.totalAmount),
                counterpartyContactId: labour.contactId ?? null,
                expectedDirection: PAYMENT_DIRECTION.OUT,
                linkedExpenseId: labour.expenseId ?? null,
                linkedLabourId: labour.id,
            };
        }

        if (targetType === PAYMENT_TARGET_TYPE.EQUIPMENT_RENTAL) {
            const rental = await EquipmentRental.findByPk(targetId, {
                transaction,
                lock: transaction.LOCK.UPDATE,
            });
            if (!rental || (expectedUserId && rental.userId !== expectedUserId)) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, PAYMENT_ERROR_MESSAGES.TARGET_NOT_FOUND);
            }
            return {
                ownerUserId: rental.userId,
                farmYearId: rental.farmYearId ?? null,
                farmId: null,
                totalPaise: toPaise(rental.totalAmount),
                counterpartyContactId: rental.partyContactId,
                expectedDirection: PAYMENT_DIRECTION.IN,
            };
        }

        if (targetType === PAYMENT_TARGET_TYPE.EQUIPMENT_EXPENSE) {
            const eqExpense = await EquipmentExpense.findByPk(targetId, {
                transaction,
                lock: transaction.LOCK.UPDATE,
            });
            if (!eqExpense || (expectedUserId && eqExpense.userId !== expectedUserId)) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, PAYMENT_ERROR_MESSAGES.TARGET_NOT_FOUND);
            }
            return {
                ownerUserId: eqExpense.userId,
                farmYearId: eqExpense.farmYearId ?? null,
                farmId: null,
                totalPaise: toPaise(eqExpense.totalAmount),
                counterpartyContactId: eqExpense.contactId ?? null,
                expectedDirection: PAYMENT_DIRECTION.OUT,
            };
        }

        if (targetType === PAYMENT_TARGET_TYPE.EQUIPMENT_DRIVER) {
            const driverContact = await Contact.findByPk(targetId, {
                transaction,
                lock: transaction.LOCK.UPDATE,
            });
            if (!driverContact || (expectedUserId && driverContact.userId !== expectedUserId)) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, PAYMENT_ERROR_MESSAGES.TARGET_NOT_FOUND);
            }
            return {
                ownerUserId: driverContact.userId,
                farmYearId: null,
                farmId: null,
                totalPaise: Number.MAX_SAFE_INTEGER,
                unbounded: true,
                counterpartyContactId: driverContact.id,
                expectedDirection: PAYMENT_DIRECTION.OUT,
            };
        }

        throw new ApiError(HTTP_STATUS.BAD_REQUEST, PAYMENT_ERROR_MESSAGES.UNSUPPORTED_TARGET_TYPE);
    }

    private async sumTargetPaidPaise(
        targetType: PAYMENT_TARGET_TYPE,
        targetId: string,
        transaction: Transaction,
        excludePaymentId?: string,
        linkedIds?: { linkedExpenseId?: string | null; linkedLabourId?: string | null },
    ): Promise<number> {
        const pairFilters: WhereOptions<IPaymentAttributes>[] = [];

        if (linkedIds?.linkedExpenseId) {
            pairFilters.push({ targetType: PAYMENT_TARGET_TYPE.EXPENSE, targetId: linkedIds.linkedExpenseId });
        }
        if (linkedIds?.linkedLabourId) {
            pairFilters.push({ targetType: PAYMENT_TARGET_TYPE.LABOUR_ENTRY, targetId: linkedIds.linkedLabourId });
        }

        const baseFilter: WhereOptions<IPaymentAttributes> = pairFilters.length > 1 ? { [Op.or]: pairFilters } : { targetType, targetId };

        const where: WhereOptions<IPaymentAttributes> = {
            ...baseFilter,
            ...(excludePaymentId ? { id: { [Op.ne]: excludePaymentId } } : {}),
        };
        const rows = await this.model.findAll({
            where,
            attributes: ["amount"],
            transaction,
        });
        return rows.reduce((acc, row) => acc + toPaise(row.amount), 0);
    }

    async recalculateTargetSummary(targetType: PAYMENT_TARGET_TYPE, targetId: string, transaction: Transaction, actorUserId?: string): Promise<void> {
        if (targetType === PAYMENT_TARGET_TYPE.EXPENSE || targetType === PAYMENT_TARGET_TYPE.LABOUR_ENTRY) {
            const target = await this.lockAndLoadTarget(targetType, targetId, undefined, transaction);
            const paidPaise = await this.sumTargetPaidPaise(targetType, targetId, transaction, undefined, target);
            const pendingPaise = Math.max(0, target.totalPaise - paidPaise);
            const status = computePaymentStatus(target.totalPaise, paidPaise);

            if (target.linkedExpenseId) {
                await Expense.update(
                    {
                        paidAmount: fromPaise(paidPaise),
                        pendingAmount: fromPaise(pendingPaise),
                        paymentStatus: status,
                        ...(actorUserId ? { updatedBy: actorUserId } : {}),
                    },
                    { where: { id: target.linkedExpenseId }, transaction },
                );
            }

            if (target.linkedLabourId) {
                await LabourEntry.update(
                    {
                        paidAmount: fromPaise(paidPaise),
                        pendingAmount: fromPaise(pendingPaise),
                        paymentStatus: status,
                        ...(actorUserId ? { updatedBy: actorUserId } : {}),
                    },
                    { where: { id: target.linkedLabourId }, transaction },
                );
            }
            return;
        }

        if (targetType === PAYMENT_TARGET_TYPE.INCOME) {
            const income = await Income.findByPk(targetId, {
                transaction,
                lock: transaction.LOCK.UPDATE,
            });
            if (!income) {
                return;
            }
            const totalPaise = toPaise(income.totalAmount);
            const receivedPaise = await this.sumTargetPaidPaise(PAYMENT_TARGET_TYPE.INCOME, targetId, transaction);
            const pendingPaise = Math.max(0, totalPaise - receivedPaise);

            await income.update(
                {
                    receivedAmount: fromPaise(receivedPaise),
                    pendingAmount: fromPaise(pendingPaise),
                    paymentStatus: computePaymentStatus(totalPaise, receivedPaise),
                    ...(actorUserId ? { updatedBy: actorUserId } : {}),
                },
                { transaction },
            );
            return;
        }

        if (targetType === PAYMENT_TARGET_TYPE.EQUIPMENT_RENTAL) {
            const rental = await EquipmentRental.findByPk(targetId, {
                transaction,
                lock: transaction.LOCK.UPDATE,
            });
            if (!rental) {
                return;
            }
            const totalPaise = toPaise(rental.totalAmount);
            const receivedPaise = await this.sumTargetPaidPaise(PAYMENT_TARGET_TYPE.EQUIPMENT_RENTAL, targetId, transaction);
            const pendingPaise = Math.max(0, totalPaise - receivedPaise);

            await rental.update(
                {
                    receivedAmount: fromPaise(receivedPaise),
                    pendingAmount: fromPaise(pendingPaise),
                    paymentStatus: computePaymentStatus(totalPaise, receivedPaise),
                    ...(actorUserId ? { updatedBy: actorUserId } : {}),
                },
                { transaction },
            );
            return;
        }

        if (targetType === PAYMENT_TARGET_TYPE.EQUIPMENT_EXPENSE) {
            const eqExpense = await EquipmentExpense.findByPk(targetId, {
                transaction,
                lock: transaction.LOCK.UPDATE,
            });
            if (!eqExpense) {
                return;
            }
            const totalPaise = toPaise(eqExpense.totalAmount);
            const paidPaise = await this.sumTargetPaidPaise(PAYMENT_TARGET_TYPE.EQUIPMENT_EXPENSE, targetId, transaction);
            const pendingPaise = Math.max(0, totalPaise - paidPaise);

            await eqExpense.update(
                {
                    paidAmount: fromPaise(paidPaise),
                    pendingAmount: fromPaise(pendingPaise),
                    paymentStatus: computePaymentStatus(totalPaise, paidPaise),
                    ...(actorUserId ? { updatedBy: actorUserId } : {}),
                },
                { transaction },
            );
        }
    }

    async recordPayment(payload: TPaymentCreatePayload, actorUserId: string, isAdmin: boolean, externalTransaction?: Transaction): Promise<Payment> {
        const amountPaise = toPaise(payload.amount);
        if (amountPaise <= 0) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, PAYMENT_ERROR_MESSAGES.INVALID_AMOUNT);
        }

        const execute = async (transaction: Transaction): Promise<{ payment: Payment; ownerUserId: string; farmYearId: string | null; farmId: string | null }> => {
            const expectedOwner = isAdmin ? payload.userId : actorUserId;
            const target = await this.lockAndLoadTarget(payload.targetType, payload.targetId, expectedOwner, transaction);

            if (!target.unbounded) {
                const alreadyPaidPaise = await this.sumTargetPaidPaise(payload.targetType, payload.targetId, transaction, undefined, target);
                const remainingPaise = Math.max(0, target.totalPaise - alreadyPaidPaise);
                if (amountPaise > remainingPaise) {
                    throw new ApiError(HTTP_STATUS.BAD_REQUEST, `${PAYMENT_ERROR_MESSAGES.EXCEEDS_PENDING} (Pending: ${fromPaise(remainingPaise)})`);
                }
            }

            let resolvedPartnerContactId = normalizeOptionalString(payload.partnerContactId) ?? null;
            if (resolvedPartnerContactId) {
                const partnerContact = await this.contactService.findByPk(resolvedPartnerContactId, { transaction });
                if (!partnerContact || partnerContact.userId !== target.ownerUserId) {
                    throw new ApiError(HTTP_STATUS.BAD_REQUEST, PAYMENT_ERROR_MESSAGES.INVALID_CONTACT);
                }
            } else {
                const selfContact = await this.contactService.getOrCreateSelfContact(target.ownerUserId, {
                    actorUserId,
                    transaction,
                });
                resolvedPartnerContactId = selfContact.id;
            }

            const payment = await this.create(
                {
                    userId: target.ownerUserId,
                    farmYearId: target.farmYearId ?? normalizeOptionalString(payload.farmYearId) ?? null,
                    direction: payload.direction ?? target.expectedDirection,
                    targetType: payload.targetType,
                    targetId: payload.targetId,
                    partnerContactId: resolvedPartnerContactId,
                    counterpartyContactId: target.counterpartyContactId,
                    amount: fromPaise(amountPaise),
                    paymentDate: toIsoDateOnly(payload.paymentDate),
                    paymentMode: payload.paymentMode ?? PAYMENT_MODE.CASH,
                    referenceNo: normalizeOptionalString(payload.referenceNo) ?? null,
                    notes: normalizeOptionalString(payload.notes) ?? null,
                },
                { transaction, userId: actorUserId },
            );

            await this.recalculateTargetSummary(payload.targetType, payload.targetId, transaction, actorUserId);

            return {
                payment,
                ownerUserId: target.ownerUserId,
                farmYearId: target.farmYearId,
                farmId: target.farmId,
            };
        };

        if (externalTransaction) {
            const { payment } = await execute(externalTransaction);
            return payment;
        }

        const { payment, ownerUserId, farmYearId, farmId } = await sequelize.transaction(execute);

        await this.auditLogService.recordAudit({
            ownerUserId,
            actorUserId,
            entityType: AUDIT_ENTITY_TYPE.PAYMENT,
            entityId: payment.id,
            action: AUDIT_ACTION.CREATE,
            farmId,
            farmYearId,
            afterData: payment,
            summary: `Recorded ${payment.direction} payment of ₹${payment.amount}`,
        });

        return payment;
    }

    async updatePayment(payload: TPaymentUpdatePayload, actorUserId: string, isAdmin: boolean): Promise<Payment | null> {
        const { existingSnapshot, updated } = await sequelize.transaction(async (transaction) => {
            const existing = await this.findByPk(payload.id, { transaction, lock: transaction.LOCK.UPDATE });
            if (!existing) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, PAYMENT_ERROR_MESSAGES.NOT_FOUND);
            }
            if (!isAdmin && existing.userId !== actorUserId) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, PAYMENT_ERROR_MESSAGES.FORBIDDEN);
            }

            const snapshot = existing.toJSON();
            const target = await this.lockAndLoadTarget(existing.targetType, existing.targetId, undefined, transaction);

            const newAmountPaise = payload.amount !== undefined ? toPaise(payload.amount) : toPaise(existing.amount);
            if (newAmountPaise <= 0) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, PAYMENT_ERROR_MESSAGES.INVALID_AMOUNT);
            }

            if (!target.unbounded) {
                const otherPaidPaise = await this.sumTargetPaidPaise(existing.targetType, existing.targetId, transaction, existing.id, target);
                const maxAllowedPaise = Math.max(0, target.totalPaise - otherPaidPaise);
                if (newAmountPaise > maxAllowedPaise) {
                    throw new ApiError(HTTP_STATUS.BAD_REQUEST, `${PAYMENT_ERROR_MESSAGES.EXCEEDS_PENDING} (Max allowed: ${fromPaise(maxAllowedPaise)})`);
                }
            }

            let resolvedPartnerContactId = existing.partnerContactId;
            if (payload.partnerContactId !== undefined) {
                const cleanPartnerId = normalizeOptionalString(payload.partnerContactId) ?? null;
                if (cleanPartnerId) {
                    const partner = await this.contactService.findByPk(cleanPartnerId, { transaction });
                    if (!partner || partner.userId !== existing.userId) {
                        throw new ApiError(HTTP_STATUS.BAD_REQUEST, PAYMENT_ERROR_MESSAGES.INVALID_CONTACT);
                    }
                    resolvedPartnerContactId = partner.id;
                } else {
                    const selfContact = await this.contactService.getOrCreateSelfContact(existing.userId, {
                        actorUserId,
                        transaction,
                    });
                    resolvedPartnerContactId = selfContact.id;
                }
            }

            const [, rows] = await this.update(
                { id: existing.id },
                {
                    partnerContactId: resolvedPartnerContactId,
                    amount: fromPaise(newAmountPaise),
                    ...(payload.paymentDate !== undefined ? { paymentDate: toIsoDateOnly(payload.paymentDate) } : {}),
                    ...(payload.paymentMode !== undefined ? { paymentMode: payload.paymentMode } : {}),
                    ...(payload.referenceNo !== undefined ? { referenceNo: normalizeOptionalString(payload.referenceNo) ?? null } : {}),
                    ...(payload.notes !== undefined ? { notes: normalizeOptionalString(payload.notes) ?? null } : {}),
                },
                { transaction, userId: actorUserId },
            );

            await this.recalculateTargetSummary(existing.targetType, existing.targetId, transaction, actorUserId);

            return {
                existingSnapshot: snapshot,
                updated: rows?.[0] ?? null,
            };
        });

        await this.auditLogService.recordAudit({
            ownerUserId: existingSnapshot.userId,
            actorUserId,
            entityType: AUDIT_ENTITY_TYPE.PAYMENT,
            entityId: existingSnapshot.id,
            action: AUDIT_ACTION.UPDATE,
            farmYearId: existingSnapshot.farmYearId ?? null,
            beforeData: existingSnapshot,
            afterData: updated,
            summary: `Updated payment ${existingSnapshot.id}`,
        });

        return updated;
    }

    async deletePayment(id: string, actorUserId: string, isAdmin: boolean): Promise<{ deletedCount: number }> {
        const { existingSnapshot, deletedCount } = await sequelize.transaction(async (transaction) => {
            const existing = await this.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
            if (!existing) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, PAYMENT_ERROR_MESSAGES.NOT_FOUND);
            }
            if (!isAdmin && existing.userId !== actorUserId) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, PAYMENT_ERROR_MESSAGES.FORBIDDEN);
            }

            const snapshot = existing.toJSON();
            const count = await this.delete({ id: existing.id }, { transaction, userId: actorUserId });
            await this.recalculateTargetSummary(existing.targetType, existing.targetId, transaction, actorUserId);

            return { existingSnapshot: snapshot, deletedCount: count };
        });

        if (deletedCount > 0) {
            await this.auditLogService.recordAudit({
                ownerUserId: existingSnapshot.userId,
                actorUserId: actorUserId || ERROR_MESSAGES.UNAUTHORIZED,
                entityType: AUDIT_ENTITY_TYPE.PAYMENT,
                entityId: existingSnapshot.id,
                action: AUDIT_ACTION.DELETE,
                farmYearId: existingSnapshot.farmYearId ?? null,
                beforeData: existingSnapshot,
                summary: `Deleted payment of ₹${existingSnapshot.amount}`,
            });
        }

        return { deletedCount };
    }
}
