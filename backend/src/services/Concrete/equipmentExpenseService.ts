import { type Includeable, Op, type WhereOptions } from "sequelize";
import { delay, inject, injectable } from "tsyringe";
import { AUDIT_ACTION, AUDIT_ENTITY_TYPE, CONTACT_TYPE, EQUIPMENT_EXPENSE_CATEGORY, HTTP_STATUS, PAYMENT_DIRECTION, PAYMENT_MODE, PAYMENT_TARGET_TYPE } from "../../constants/app";
import { EQUIPMENT_EXPENSE_ERROR_MESSAGES, ERROR_MESSAGES } from "../../constants/errorMessages";
import { ApiError } from "../../helpers/apiError";
import { computeExactTotalPaise } from "../../helpers/cropAllocationHelper";
import { computePaymentStatus, fromPaise, toPaise } from "../../helpers/moneyHelper";
import { normalizeOptionalString, normalizeToArray, parseSequelizeOrder, toIsoDateOnly } from "../../helpers/utils";
import type { IEquipmentExpenseAttributes } from "../../interfaces";
import { sequelize } from "../../models/psql";
import { Contact } from "../../models/psql/contactModel";
import { EquipmentExpense } from "../../models/psql/equipmentExpenseModel";
import { Equipment } from "../../models/psql/equipmentModel";
import { FarmYear } from "../../models/psql/farmYearModel";
import { Payment } from "../../models/psql/paymentModel";
import type { TEquipmentExpenseCreatePayload, TEquipmentExpenseUpdatePayload } from "../../types";
import type { IAuditLogService } from "../Contracts/IAuditLogService";
import type { IContactService } from "../Contracts/IContactService";
import type { IEquipmentExpenseService, TEquipmentExpenseFilterReqData } from "../Contracts/IEquipmentExpenseService";
import type { IPaymentService } from "../Contracts/IPaymentService";
import type { ISequelizeFilterResult, ISequelizePaginationFindOptions } from "../Contracts/ISequelizeCommonService";
import { AuditLogService } from "./auditLogService";
import { ContactService } from "./contactService";
import { PaymentService } from "./paymentService";
import { SequelizeCommonService } from "./sequelizeCommonService";

@injectable()
export class EquipmentExpenseService extends SequelizeCommonService<EquipmentExpense> implements IEquipmentExpenseService {
    constructor(
        @inject(delay(() => ContactService))
        private contactService: IContactService,
        @inject(delay(() => PaymentService))
        private paymentService: IPaymentService,
        @inject(delay(() => AuditLogService))
        private auditLogService: IAuditLogService,
    ) {
        super(EquipmentExpense);
    }

    private addDocsDetails(): Includeable[] {
        return [
            {
                model: Equipment,
                as: "equipment",
                attributes: ["id", "name", "category", "brandModel"],
                required: false,
            },
            {
                model: Contact,
                as: "contact",
                attributes: ["id", "name", "phone", "contactType"],
                required: false,
            },
            {
                model: FarmYear,
                as: "farmYear",
                attributes: ["id", "label", "isCurrent", "status"],
                required: false,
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

    getFilter(reqData: TEquipmentExpenseFilterReqData): ISequelizeFilterResult<EquipmentExpense, IEquipmentExpenseAttributes> {
        const where: WhereOptions<IEquipmentExpenseAttributes> = {};

        if (reqData.id !== undefined) {
            Object.assign(where, { id: { [Op.in]: normalizeToArray(reqData.id) } });
        }
        if (reqData.userId !== undefined) {
            Object.assign(where, { userId: { [Op.in]: normalizeToArray(reqData.userId) } });
        }
        if (reqData.farmYearId !== undefined) {
            Object.assign(where, { farmYearId: { [Op.in]: normalizeToArray(reqData.farmYearId) } });
        }
        if (reqData.equipmentId !== undefined) {
            Object.assign(where, { equipmentId: { [Op.in]: normalizeToArray(reqData.equipmentId) } });
        }
        if (reqData.contactId !== undefined) {
            Object.assign(where, { contactId: { [Op.in]: normalizeToArray(reqData.contactId) } });
        }
        if (reqData.category !== undefined) {
            Object.assign(where, { category: { [Op.in]: normalizeToArray(reqData.category) } });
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
            Object.assign(where, { expenseDate: dateFilter });
        }

        if (typeof reqData.search === "string" && reqData.search.trim().length > 0) {
            const pattern = `%${reqData.search.trim()}%`;
            Object.assign(where, {
                [Op.or]: [{ title: { [Op.iLike]: pattern } }, { notes: { [Op.iLike]: pattern } }],
            });
        }

        const includeDetails = reqData.includeDetails !== false;

        const options: ISequelizePaginationFindOptions<EquipmentExpense> = {
            order: parseSequelizeOrder(reqData.order, reqData.sort ?? [["expenseDate", "DESC"]]),
            ...(includeDetails ? { include: this.addDocsDetails() } : {}),
            ...(reqData.page !== undefined ? { page: Number(reqData.page) } : {}),
            ...(reqData.limit !== undefined ? { limit: Number(reqData.limit) } : {}),
        };

        return { where, options };
    }

    async createExpense(payload: TEquipmentExpenseCreatePayload, actorUserId: string, isAdmin: boolean): Promise<EquipmentExpense> {
        const targetUserId = isAdmin && payload.userId ? payload.userId : actorUserId;
        if (!targetUserId) {
            throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
        }

        const cleanFarmYearId = normalizeOptionalString(payload.farmYearId) ?? null;
        if (cleanFarmYearId) {
            const farmYear = await FarmYear.findByPk(cleanFarmYearId);
            if (!farmYear || farmYear.userId !== targetUserId) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, EQUIPMENT_EXPENSE_ERROR_MESSAGES.INVALID_FARM_YEAR);
            }
        }

        const equipment = await Equipment.findByPk(payload.equipmentId);
        if (!equipment || equipment.userId !== targetUserId) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, EQUIPMENT_EXPENSE_ERROR_MESSAGES.INVALID_EQUIPMENT);
        }

        const totalPaise = computeExactTotalPaise(EQUIPMENT_EXPENSE_ERROR_MESSAGES.TOTAL_AMOUNT_REQUIRED, payload.totalAmount, payload.qty, payload.rate);
        const initialPaidPaise = toPaise(payload.paidAmount ?? 0);
        if (initialPaidPaise > totalPaise) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, EQUIPMENT_EXPENSE_ERROR_MESSAGES.PAID_EXCEEDS_TOTAL);
        }

        const cleanContactId = normalizeOptionalString(payload.contactId);
        const cleanContactName = normalizeOptionalString(payload.contactName);
        const cleanContactPhone = normalizeOptionalString(payload.contactPhone);
        const hasContactInput = Boolean(cleanContactId || cleanContactName || cleanContactPhone);

        if (payload.category === EQUIPMENT_EXPENSE_CATEGORY.DRIVER_SALARY && !hasContactInput) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, EQUIPMENT_EXPENSE_ERROR_MESSAGES.DRIVER_REQUIRED_FOR_SALARY);
        }
        if (initialPaidPaise < totalPaise && !hasContactInput) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, EQUIPMENT_EXPENSE_ERROR_MESSAGES.CONTACT_REQUIRED_FOR_CREDIT);
        }

        const created = await sequelize.transaction(async (transaction) => {
            let resolvedContactId: string | null = null;
            if (hasContactInput) {
                const defaultType = payload.category === EQUIPMENT_EXPENSE_CATEGORY.DRIVER_SALARY ? CONTACT_TYPE.DRIVER : CONTACT_TYPE.SHOP;
                const contact = await this.contactService.resolveOrCreateContact({
                    userId: targetUserId,
                    contactId: cleanContactId,
                    name: cleanContactName,
                    phone: cleanContactPhone,
                    countryCode: payload.contactCountryCode,
                    contactType: payload.contactType ?? defaultType,
                    village: payload.contactVillage,
                    actorUserId,
                    transaction,
                });
                resolvedContactId = contact.id;
            }

            const pendingPaise = Math.max(0, totalPaise - initialPaidPaise);
            const expense = await this.create(
                {
                    userId: targetUserId,
                    farmYearId: cleanFarmYearId,
                    equipmentId: equipment.id,
                    contactId: resolvedContactId,
                    category: payload.category,
                    expenseDate: toIsoDateOnly(payload.expenseDate),
                    title: payload.title.trim(),
                    qty: payload.qty ?? null,
                    unit: payload.unit ?? null,
                    rate: payload.rate ?? null,
                    totalAmount: fromPaise(totalPaise),
                    paidAmount: fromPaise(initialPaidPaise),
                    pendingAmount: fromPaise(pendingPaise),
                    paymentStatus: computePaymentStatus(totalPaise, initialPaidPaise),
                    attachmentUrls: Array.isArray(payload.attachmentUrls) ? payload.attachmentUrls : [],
                    notes: normalizeOptionalString(payload.notes) ?? null,
                },
                { transaction, userId: actorUserId },
            );

            if (initialPaidPaise > 0) {
                await this.paymentService.recordPayment(
                    {
                        userId: targetUserId,
                        direction: PAYMENT_DIRECTION.OUT,
                        targetType: PAYMENT_TARGET_TYPE.EQUIPMENT_EXPENSE,
                        targetId: expense.id,
                        partnerContactId: payload.paidByContactId ?? null,
                        amount: fromPaise(initialPaidPaise),
                        paymentDate: toIsoDateOnly(payload.expenseDate),
                        paymentMode: payload.paymentMode ?? PAYMENT_MODE.CASH,
                        referenceNo: null,
                        notes: payload.notes ?? null,
                    },
                    actorUserId,
                    isAdmin,
                    transaction,
                );
            }

            return expense;
        });

        await this.auditLogService.recordAudit({
            ownerUserId: targetUserId,
            actorUserId,
            entityType: AUDIT_ENTITY_TYPE.EQUIPMENT_EXPENSE,
            entityId: created.id,
            action: AUDIT_ACTION.CREATE,
            farmYearId: cleanFarmYearId,
            afterData: created,
            summary: `Recorded equipment expense "${created.title}" of ₹${created.totalAmount}`,
        });

        return this.getExpenseById(created.id, actorUserId, isAdmin, true);
    }

    async getExpenseById(id: string, requesterUserId: string, isAdmin: boolean, includeDetails = true): Promise<EquipmentExpense> {
        const record = await this.findByPk(id, {
            ...(includeDetails ? { include: this.addDocsDetails() } : {}),
        });
        if (!record) {
            throw new ApiError(HTTP_STATUS.NOT_FOUND, EQUIPMENT_EXPENSE_ERROR_MESSAGES.NOT_FOUND);
        }
        if (!isAdmin && record.userId !== requesterUserId) {
            throw new ApiError(HTTP_STATUS.FORBIDDEN, EQUIPMENT_EXPENSE_ERROR_MESSAGES.FORBIDDEN);
        }
        return record;
    }

    async updateExpense(id: string, payload: TEquipmentExpenseUpdatePayload, actorUserId: string, isAdmin: boolean): Promise<EquipmentExpense | null> {
        const { beforeSnapshot } = await sequelize.transaction(async (transaction) => {
            const existing = await this.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
            if (!existing) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, EQUIPMENT_EXPENSE_ERROR_MESSAGES.NOT_FOUND);
            }
            if (!isAdmin && existing.userId !== actorUserId) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, EQUIPMENT_EXPENSE_ERROR_MESSAGES.FORBIDDEN);
            }

            const before = existing.toJSON();
            const nextFarmYearId = payload.farmYearId !== undefined ? (normalizeOptionalString(payload.farmYearId) ?? null) : existing.farmYearId;
            if (nextFarmYearId) {
                const fy = await FarmYear.findByPk(nextFarmYearId, { transaction });
                if (!fy || fy.userId !== existing.userId) {
                    throw new ApiError(HTTP_STATUS.BAD_REQUEST, EQUIPMENT_EXPENSE_ERROR_MESSAGES.INVALID_FARM_YEAR);
                }
            }

            const nextEquipmentId = payload.equipmentId ?? existing.equipmentId;
            if (payload.equipmentId !== undefined) {
                const eq = await Equipment.findByPk(nextEquipmentId, { transaction });
                if (!eq || eq.userId !== existing.userId) {
                    throw new ApiError(HTTP_STATUS.BAD_REQUEST, EQUIPMENT_EXPENSE_ERROR_MESSAGES.INVALID_EQUIPMENT);
                }
            }

            const nextCategory = payload.category ?? existing.category;
            let nextContactId = existing.contactId;
            if (payload.contactId !== undefined || payload.contactName !== undefined || payload.contactPhone !== undefined) {
                const cleanContactId = normalizeOptionalString(payload.contactId);
                const cleanContactName = normalizeOptionalString(payload.contactName);
                const cleanContactPhone = normalizeOptionalString(payload.contactPhone);
                if (cleanContactId || cleanContactName || cleanContactPhone) {
                    const defaultType = nextCategory === EQUIPMENT_EXPENSE_CATEGORY.DRIVER_SALARY ? CONTACT_TYPE.DRIVER : CONTACT_TYPE.SHOP;
                    const contact = await this.contactService.resolveOrCreateContact({
                        userId: existing.userId,
                        contactId: cleanContactId,
                        name: cleanContactName,
                        phone: cleanContactPhone,
                        countryCode: payload.contactCountryCode,
                        contactType: payload.contactType ?? defaultType,
                        village: payload.contactVillage,
                        actorUserId,
                        transaction,
                    });
                    nextContactId = contact.id;
                } else {
                    nextContactId = null;
                }
            }

            if (nextCategory === EQUIPMENT_EXPENSE_CATEGORY.DRIVER_SALARY && !nextContactId) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, EQUIPMENT_EXPENSE_ERROR_MESSAGES.DRIVER_REQUIRED_FOR_SALARY);
            }

            const nextQty = payload.qty !== undefined ? payload.qty : existing.qty !== null && existing.qty !== undefined ? Number(existing.qty) : null;
            const nextRate = payload.rate !== undefined ? payload.rate : existing.rate !== null && existing.rate !== undefined ? Number(existing.rate) : null;
            const totalPaise =
                payload.totalAmount !== undefined || payload.qty !== undefined || payload.rate !== undefined
                    ? computeExactTotalPaise(EQUIPMENT_EXPENSE_ERROR_MESSAGES.TOTAL_AMOUNT_REQUIRED, payload.totalAmount, nextQty, nextRate)
                    : toPaise(existing.totalAmount);

            const paidPaise = toPaise(existing.paidAmount);
            if (totalPaise < paidPaise) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, EQUIPMENT_EXPENSE_ERROR_MESSAGES.TOTAL_BELOW_PAID);
            }
            if (paidPaise < totalPaise && !nextContactId) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, EQUIPMENT_EXPENSE_ERROR_MESSAGES.CONTACT_REQUIRED_FOR_CREDIT);
            }

            const pendingPaise = Math.max(0, totalPaise - paidPaise);

            await this.update(
                { id },
                {
                    farmYearId: nextFarmYearId,
                    equipmentId: nextEquipmentId,
                    contactId: nextContactId,
                    category: nextCategory,
                    ...(payload.expenseDate !== undefined ? { expenseDate: toIsoDateOnly(payload.expenseDate) } : {}),
                    ...(payload.title !== undefined ? { title: payload.title.trim() } : {}),
                    qty: nextQty,
                    ...(payload.unit !== undefined ? { unit: payload.unit } : {}),
                    rate: nextRate !== null ? fromPaise(toPaise(nextRate)) : null,
                    totalAmount: fromPaise(totalPaise),
                    pendingAmount: fromPaise(pendingPaise),
                    paymentStatus: computePaymentStatus(totalPaise, paidPaise),
                    ...(payload.attachmentUrls !== undefined ? { attachmentUrls: payload.attachmentUrls } : {}),
                    ...(payload.notes !== undefined ? { notes: normalizeOptionalString(payload.notes) ?? null } : {}),
                },
                { transaction, userId: actorUserId },
            );

            return { beforeSnapshot: before };
        });

        const reloaded = await this.getExpenseById(id, actorUserId, isAdmin, true);

        await this.auditLogService.recordAudit({
            ownerUserId: beforeSnapshot.userId,
            actorUserId,
            entityType: AUDIT_ENTITY_TYPE.EQUIPMENT_EXPENSE,
            entityId: id,
            action: AUDIT_ACTION.UPDATE,
            farmYearId: reloaded.farmYearId ?? null,
            beforeData: beforeSnapshot,
            afterData: reloaded,
            summary: `Updated equipment expense "${reloaded.title}"`,
        });

        return reloaded;
    }

    async deleteExpense(id: string, actorUserId: string, isAdmin: boolean): Promise<{ deletedCount: number }> {
        const { snapshot, deletedCount } = await sequelize.transaction(async (transaction) => {
            const existing = await this.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
            if (!existing) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, EQUIPMENT_EXPENSE_ERROR_MESSAGES.NOT_FOUND);
            }
            if (!isAdmin && existing.userId !== actorUserId) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, EQUIPMENT_EXPENSE_ERROR_MESSAGES.FORBIDDEN);
            }

            const existingSnapshot = existing.toJSON();
            await Payment.destroy({
                where: { targetType: PAYMENT_TARGET_TYPE.EQUIPMENT_EXPENSE, targetId: id },
                transaction,
            });
            const count = await this.delete({ id }, { transaction, userId: actorUserId });

            return { snapshot: existingSnapshot, deletedCount: count };
        });

        if (deletedCount > 0) {
            await this.auditLogService.recordAudit({
                ownerUserId: snapshot.userId,
                actorUserId,
                entityType: AUDIT_ENTITY_TYPE.EQUIPMENT_EXPENSE,
                entityId: id,
                action: AUDIT_ACTION.DELETE,
                farmYearId: snapshot.farmYearId ?? null,
                beforeData: snapshot,
                summary: `Deleted equipment expense "${snapshot.title}" (₹${snapshot.totalAmount})`,
            });
        }

        return { deletedCount };
    }
}
