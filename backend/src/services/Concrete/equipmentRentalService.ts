import { type Includeable, Op, type WhereOptions } from "sequelize";
import { delay, inject, injectable } from "tsyringe";
import { AUDIT_ACTION, AUDIT_ENTITY_TYPE, CONTACT_TYPE, HTTP_STATUS, PAYMENT_DIRECTION, PAYMENT_MODE, PAYMENT_TARGET_TYPE, RENTAL_BILLING_UNIT, RENTAL_DRIVER_FEE_TYPE } from "../../constants/app";
import { EQUIPMENT_RENTAL_ERROR_MESSAGES, ERROR_MESSAGES } from "../../constants/errorMessages";
import { ApiError } from "../../helpers/apiError";
import { validatePartnerShareOverrides } from "../../helpers/cropAllocationHelper";
import { computePaymentStatus, fromPaise, toPaise } from "../../helpers/moneyHelper";
import { normalizeOptionalString, normalizeToArray, parseSequelizeOrder, toIsoDateOnly } from "../../helpers/utils";
import type { IEquipmentRentalAttributes } from "../../interfaces";
import { sequelize } from "../../models/psql";
import { Contact } from "../../models/psql/contactModel";
import { Equipment } from "../../models/psql/equipmentModel";
import { EquipmentRental } from "../../models/psql/equipmentRentalModel";
import { FarmYear } from "../../models/psql/farmYearModel";
import { Payment } from "../../models/psql/paymentModel";
import type { TEquipmentRentalCreatePayload, TEquipmentRentalUpdatePayload } from "../../types";
import type { IAuditLogService } from "../Contracts/IAuditLogService";
import type { IContactService } from "../Contracts/IContactService";
import type { IEquipmentRentalService, TEquipmentRentalFilterReqData } from "../Contracts/IEquipmentRentalService";
import type { IPaymentService } from "../Contracts/IPaymentService";
import type { ISequelizeFilterResult, ISequelizePaginationFindOptions } from "../Contracts/ISequelizeCommonService";
import { AuditLogService } from "./auditLogService";
import { ContactService } from "./contactService";
import { PaymentService } from "./paymentService";
import { SequelizeCommonService } from "./sequelizeCommonService";

const computeRentalTotalPaise = (params: {
    billingUnit: RENTAL_BILLING_UNIT;
    durationMinutes?: number | null;
    qty?: number | null;
    rate?: number | null;
    explicitTotalAmount?: number | null;
}): { totalPaise: number; resolvedQty: number | null; resolvedDurationMinutes: number | null } => {
    const { billingUnit, durationMinutes, qty, rate, explicitTotalAmount } = params;

    const rawDuration = durationMinutes !== undefined && durationMinutes !== null && Number(durationMinutes) > 0 ? Math.round(Number(durationMinutes)) : null;
    const rawQty = qty !== undefined && qty !== null && Number(qty) > 0 ? Number(qty) : null;
    const cleanDuration = rawDuration ?? (billingUnit === RENTAL_BILLING_UNIT.HOUR && rawQty !== null ? Math.round(rawQty * 60) : null);
    const cleanQty = rawDuration && billingUnit === RENTAL_BILLING_UNIT.HOUR ? Number((rawDuration / 60).toFixed(3)) : rawQty;

    if (explicitTotalAmount !== undefined && explicitTotalAmount !== null && Number(explicitTotalAmount) > 0) {
        return {
            totalPaise: toPaise(explicitTotalAmount),
            resolvedQty: cleanQty,
            resolvedDurationMinutes: cleanDuration,
        };
    }

    if (cleanDuration && billingUnit === RENTAL_BILLING_UNIT.HOUR && rate !== undefined && rate !== null && Number(rate) >= 0) {
        const computedPaise = Math.round((cleanDuration / 60) * Number(rate) * 100);
        return {
            totalPaise: computedPaise,
            resolvedQty: cleanQty,
            resolvedDurationMinutes: cleanDuration,
        };
    }

    if (cleanQty && cleanQty > 0 && rate !== undefined && rate !== null && Number(rate) >= 0) {
        return {
            totalPaise: Math.round(cleanQty * Number(rate) * 100),
            resolvedQty: cleanQty,
            resolvedDurationMinutes: cleanDuration,
        };
    }

    throw new ApiError(HTTP_STATUS.BAD_REQUEST, EQUIPMENT_RENTAL_ERROR_MESSAGES.TOTAL_AMOUNT_REQUIRED);
};

const computeDriverFeePaise = (params: {
    hasDriver: boolean;
    driverFeeType: RENTAL_DRIVER_FEE_TYPE;
    driverFeeRate?: number | null;
    explicitDriverFeeAmount?: number | null;
    totalPaise: number;
    billingUnit: RENTAL_BILLING_UNIT;
    durationMinutes?: number | null;
    qty?: number | null;
}): { driverFeeType: RENTAL_DRIVER_FEE_TYPE; driverFeeRate: number | null; driverFeePaise: number } => {
    const { hasDriver, driverFeeType, driverFeeRate, explicitDriverFeeAmount, totalPaise, billingUnit, durationMinutes, qty } = params;

    if (!hasDriver) {
        return { driverFeeType: RENTAL_DRIVER_FEE_TYPE.NONE, driverFeeRate: null, driverFeePaise: 0 };
    }

    if (explicitDriverFeeAmount !== undefined && explicitDriverFeeAmount !== null && Number(explicitDriverFeeAmount) >= 0) {
        return {
            driverFeeType,
            driverFeeRate: driverFeeRate !== undefined && driverFeeRate !== null ? Number(driverFeeRate) : null,
            driverFeePaise: toPaise(explicitDriverFeeAmount),
        };
    }

    const rateNum = Number(driverFeeRate ?? 0);
    if (driverFeeType === RENTAL_DRIVER_FEE_TYPE.NONE || rateNum <= 0) {
        return { driverFeeType, driverFeeRate: driverFeeRate ?? null, driverFeePaise: 0 };
    }

    if (driverFeeType === RENTAL_DRIVER_FEE_TYPE.PERCENT) {
        return {
            driverFeeType,
            driverFeeRate: rateNum,
            driverFeePaise: Math.round((totalPaise * rateNum) / 100),
        };
    }

    if (driverFeeType === RENTAL_DRIVER_FEE_TYPE.FIXED_PER_TRIP) {
        return {
            driverFeeType,
            driverFeeRate: rateNum,
            driverFeePaise: toPaise(rateNum),
        };
    }

    const exactUnits = billingUnit === RENTAL_BILLING_UNIT.HOUR && durationMinutes && durationMinutes > 0 ? durationMinutes / 60 : Number(qty ?? 1);
    return {
        driverFeeType,
        driverFeeRate: rateNum,
        driverFeePaise: Math.round(exactUnits * rateNum * 100),
    };
};

@injectable()
export class EquipmentRentalService extends SequelizeCommonService<EquipmentRental> implements IEquipmentRentalService {
    constructor(
        @inject(delay(() => ContactService))
        private contactService: IContactService,
        @inject(delay(() => PaymentService))
        private paymentService: IPaymentService,
        @inject(delay(() => AuditLogService))
        private auditLogService: IAuditLogService,
    ) {
        super(EquipmentRental);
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
                model: Equipment,
                as: "attachedEquipment",
                attributes: ["id", "name", "category", "brandModel"],
                required: false,
            },
            {
                model: Contact,
                as: "partyContact",
                attributes: ["id", "name", "phone", "contactType", "village"],
                required: false,
            },
            {
                model: Contact,
                as: "driverContact",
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

    getFilter(reqData: TEquipmentRentalFilterReqData): ISequelizeFilterResult<EquipmentRental, IEquipmentRentalAttributes> {
        const where: WhereOptions<IEquipmentRentalAttributes> = {};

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
            const equipIds = normalizeToArray(reqData.equipmentId);
            Object.assign(where, {
                [Op.or]: [{ equipmentId: { [Op.in]: equipIds } }, { attachedEquipmentId: { [Op.in]: equipIds } }],
            });
        }
        if (reqData.partyContactId !== undefined) {
            Object.assign(where, { partyContactId: { [Op.in]: normalizeToArray(reqData.partyContactId) } });
        }
        if (reqData.driverContactId !== undefined) {
            Object.assign(where, { driverContactId: { [Op.in]: normalizeToArray(reqData.driverContactId) } });
        }
        if (reqData.billingUnit !== undefined) {
            Object.assign(where, { billingUnit: { [Op.in]: normalizeToArray(reqData.billingUnit) } });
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
            Object.assign(where, { rentalDate: dateFilter });
        }

        if (typeof reqData.search === "string" && reqData.search.trim().length > 0) {
            const pattern = `%${reqData.search.trim()}%`;
            Object.assign(where, {
                [Op.or]: [{ workTitle: { [Op.iLike]: pattern } }, { village: { [Op.iLike]: pattern } }, { notes: { [Op.iLike]: pattern } }],
            });
        }

        const includeDetails = reqData.includeDetails !== false;

        const options: ISequelizePaginationFindOptions<EquipmentRental> = {
            order: parseSequelizeOrder(reqData.order, reqData.sort ?? [["rentalDate", "DESC"]]),
            ...(includeDetails ? { include: this.addDocsDetails() } : {}),
            ...(reqData.page !== undefined ? { page: Number(reqData.page) } : {}),
            ...(reqData.limit !== undefined ? { limit: Number(reqData.limit) } : {}),
        };

        return { where, options };
    }

    async createRental(payload: TEquipmentRentalCreatePayload, actorUserId: string, isAdmin: boolean): Promise<EquipmentRental> {
        const targetUserId = isAdmin && payload.userId ? payload.userId : actorUserId;
        if (!targetUserId) {
            throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
        }

        const cleanFarmYearId = normalizeOptionalString(payload.farmYearId) ?? null;
        if (cleanFarmYearId) {
            const farmYear = await FarmYear.findByPk(cleanFarmYearId);
            if (!farmYear || farmYear.userId !== targetUserId) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, EQUIPMENT_RENTAL_ERROR_MESSAGES.INVALID_FARM_YEAR);
            }
        }

        const equipment = await Equipment.findByPk(payload.equipmentId);
        if (!equipment || equipment.userId !== targetUserId) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, EQUIPMENT_RENTAL_ERROR_MESSAGES.INVALID_EQUIPMENT);
        }

        const cleanAttachedId = normalizeOptionalString(payload.attachedEquipmentId) ?? null;
        if (cleanAttachedId) {
            if (cleanAttachedId === equipment.id) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, EQUIPMENT_RENTAL_ERROR_MESSAGES.SAME_ATTACHED_EQUIPMENT);
            }
            const attached = await Equipment.findByPk(cleanAttachedId);
            if (!attached || attached.userId !== targetUserId) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, EQUIPMENT_RENTAL_ERROR_MESSAGES.INVALID_ATTACHED_EQUIPMENT);
            }
        }

        const cleanDriverId = normalizeOptionalString(payload.driverContactId) ?? null;
        if (cleanDriverId) {
            const driver = await Contact.findByPk(cleanDriverId);
            if (!driver || driver.userId !== targetUserId) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, EQUIPMENT_RENTAL_ERROR_MESSAGES.INVALID_DRIVER_CONTACT);
            }
        }

        const { totalPaise, resolvedQty, resolvedDurationMinutes } = computeRentalTotalPaise({
            billingUnit: payload.billingUnit,
            durationMinutes: payload.durationMinutes,
            qty: payload.qty,
            rate: payload.rate,
            explicitTotalAmount: payload.totalAmount,
        });

        const initialReceivedPaise = toPaise(payload.receivedAmount ?? 0);
        if (initialReceivedPaise > totalPaise) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, EQUIPMENT_RENTAL_ERROR_MESSAGES.RECEIVED_EXCEEDS_TOTAL);
        }

        const cleanShareOverrides = await validatePartnerShareOverrides({
            overrides: payload.partnerShareOverrides,
            ownerUserId: targetUserId,
            invalidContactMsg: EQUIPMENT_RENTAL_ERROR_MESSAGES.INVALID_PARTY_CONTACT,
            sumMismatchMsg: EQUIPMENT_RENTAL_ERROR_MESSAGES.SHARE_OVERRIDES_MUST_TOTAL_100,
        });
        const driverFee = computeDriverFeePaise({
            hasDriver: Boolean(cleanDriverId),
            driverFeeType: payload.driverFeeType ?? RENTAL_DRIVER_FEE_TYPE.NONE,
            driverFeeRate: payload.driverFeeRate,
            explicitDriverFeeAmount: payload.driverFeeAmount,
            totalPaise,
            billingUnit: payload.billingUnit,
            durationMinutes: resolvedDurationMinutes,
            qty: resolvedQty,
        });

        const created = await sequelize.transaction(async (transaction) => {
            const cleanPartyId = normalizeOptionalString(payload.partyContactId);
            const cleanPartyName = normalizeOptionalString(payload.partyContactName);
            const cleanPartyPhone = normalizeOptionalString(payload.partyContactPhone);

            if (!cleanPartyId && !cleanPartyName && !cleanPartyPhone) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, EQUIPMENT_RENTAL_ERROR_MESSAGES.PARTY_REQUIRED);
            }

            const partyContact = await this.contactService.resolveOrCreateContact({
                userId: targetUserId,
                contactId: cleanPartyId,
                name: cleanPartyName,
                phone: cleanPartyPhone,
                countryCode: payload.partyContactCountryCode,
                contactType: payload.partyContactType ?? CONTACT_TYPE.BUYER,
                village: payload.partyContactVillage,
                actorUserId,
                transaction,
            });

            const pendingPaise = Math.max(0, totalPaise - initialReceivedPaise);
            const rental = await this.create(
                {
                    userId: targetUserId,
                    farmYearId: cleanFarmYearId,
                    equipmentId: equipment.id,
                    attachedEquipmentId: cleanAttachedId,
                    partyContactId: partyContact.id,
                    driverContactId: cleanDriverId,
                    rentalDate: toIsoDateOnly(payload.rentalDate),
                    workTitle: payload.workTitle.trim(),
                    village: normalizeOptionalString(payload.village) ?? partyContact.village ?? null,
                    billingUnit: payload.billingUnit,
                    durationMinutes: resolvedDurationMinutes,
                    qty: resolvedQty,
                    rate: payload.rate !== undefined && payload.rate !== null ? fromPaise(toPaise(payload.rate)) : null,
                    totalAmount: fromPaise(totalPaise),
                    receivedAmount: fromPaise(initialReceivedPaise),
                    pendingAmount: fromPaise(pendingPaise),
                    paymentStatus: computePaymentStatus(totalPaise, initialReceivedPaise),
                    driverFeeType: driverFee.driverFeeType,
                    driverFeeRate: driverFee.driverFeeRate,
                    driverFeeAmount: fromPaise(driverFee.driverFeePaise),
                    partnerShareOverrides: cleanShareOverrides,
                    notes: normalizeOptionalString(payload.notes) ?? null,
                },
                { transaction, userId: actorUserId },
            );

            if (initialReceivedPaise > 0) {
                await this.paymentService.recordPayment(
                    {
                        userId: targetUserId,
                        direction: PAYMENT_DIRECTION.IN,
                        targetType: PAYMENT_TARGET_TYPE.EQUIPMENT_RENTAL,
                        targetId: rental.id,
                        partnerContactId: payload.receivedByContactId ?? null,
                        amount: fromPaise(initialReceivedPaise),
                        paymentDate: toIsoDateOnly(payload.rentalDate),
                        paymentMode: payload.paymentMode ?? PAYMENT_MODE.CASH,
                        referenceNo: null,
                        notes: payload.notes ?? null,
                    },
                    actorUserId,
                    isAdmin,
                    transaction,
                );
            }

            return rental;
        });

        await this.auditLogService.recordAudit({
            ownerUserId: targetUserId,
            actorUserId,
            entityType: AUDIT_ENTITY_TYPE.EQUIPMENT_RENTAL,
            entityId: created.id,
            action: AUDIT_ACTION.CREATE,
            farmYearId: cleanFarmYearId,
            afterData: created,
            summary: `Recorded equipment rental "${created.workTitle}" of ₹${created.totalAmount}`,
        });

        return this.getRentalById(created.id, actorUserId, isAdmin, true);
    }

    async getRentalById(id: string, requesterUserId: string, isAdmin: boolean, includeDetails = true): Promise<EquipmentRental> {
        const record = await this.findByPk(id, {
            ...(includeDetails ? { include: this.addDocsDetails() } : {}),
        });
        if (!record) {
            throw new ApiError(HTTP_STATUS.NOT_FOUND, EQUIPMENT_RENTAL_ERROR_MESSAGES.NOT_FOUND);
        }
        if (!isAdmin && record.userId !== requesterUserId) {
            throw new ApiError(HTTP_STATUS.FORBIDDEN, EQUIPMENT_RENTAL_ERROR_MESSAGES.FORBIDDEN);
        }
        return record;
    }

    async updateRental(id: string, payload: TEquipmentRentalUpdatePayload, actorUserId: string, isAdmin: boolean): Promise<EquipmentRental | null> {
        const { beforeSnapshot } = await sequelize.transaction(async (transaction) => {
            const existing = await this.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
            if (!existing) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, EQUIPMENT_RENTAL_ERROR_MESSAGES.NOT_FOUND);
            }
            if (!isAdmin && existing.userId !== actorUserId) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, EQUIPMENT_RENTAL_ERROR_MESSAGES.FORBIDDEN);
            }

            const before = existing.toJSON();
            const nextFarmYearId = payload.farmYearId !== undefined ? (normalizeOptionalString(payload.farmYearId) ?? null) : existing.farmYearId;
            if (nextFarmYearId) {
                const fy = await FarmYear.findByPk(nextFarmYearId, { transaction });
                if (!fy || fy.userId !== existing.userId) {
                    throw new ApiError(HTTP_STATUS.BAD_REQUEST, EQUIPMENT_RENTAL_ERROR_MESSAGES.INVALID_FARM_YEAR);
                }
            }

            const nextEquipmentId = payload.equipmentId ?? existing.equipmentId;
            if (payload.equipmentId !== undefined) {
                const eq = await Equipment.findByPk(nextEquipmentId, { transaction });
                if (!eq || eq.userId !== existing.userId) {
                    throw new ApiError(HTTP_STATUS.BAD_REQUEST, EQUIPMENT_RENTAL_ERROR_MESSAGES.INVALID_EQUIPMENT);
                }
            }

            const nextAttachedId = payload.attachedEquipmentId !== undefined ? (normalizeOptionalString(payload.attachedEquipmentId) ?? null) : existing.attachedEquipmentId;
            if (nextAttachedId) {
                if (nextAttachedId === nextEquipmentId) {
                    throw new ApiError(HTTP_STATUS.BAD_REQUEST, EQUIPMENT_RENTAL_ERROR_MESSAGES.SAME_ATTACHED_EQUIPMENT);
                }
                const attached = await Equipment.findByPk(nextAttachedId, { transaction });
                if (!attached || attached.userId !== existing.userId) {
                    throw new ApiError(HTTP_STATUS.BAD_REQUEST, EQUIPMENT_RENTAL_ERROR_MESSAGES.INVALID_ATTACHED_EQUIPMENT);
                }
            }

            let nextPartyContactId = existing.partyContactId;
            if (payload.partyContactId !== undefined || payload.partyContactName !== undefined || payload.partyContactPhone !== undefined) {
                const cleanPartyId = normalizeOptionalString(payload.partyContactId);
                const cleanPartyName = normalizeOptionalString(payload.partyContactName);
                const cleanPartyPhone = normalizeOptionalString(payload.partyContactPhone);
                if (!cleanPartyId && !cleanPartyName && !cleanPartyPhone) {
                    throw new ApiError(HTTP_STATUS.BAD_REQUEST, EQUIPMENT_RENTAL_ERROR_MESSAGES.PARTY_REQUIRED);
                }
                const partyContact = await this.contactService.resolveOrCreateContact({
                    userId: existing.userId,
                    contactId: cleanPartyId,
                    name: cleanPartyName,
                    phone: cleanPartyPhone,
                    countryCode: payload.partyContactCountryCode,
                    contactType: payload.partyContactType ?? CONTACT_TYPE.BUYER,
                    village: payload.partyContactVillage,
                    actorUserId,
                    transaction,
                });
                nextPartyContactId = partyContact.id;
            }

            const nextDriverContactId = payload.driverContactId !== undefined ? (normalizeOptionalString(payload.driverContactId) ?? null) : existing.driverContactId;
            if (nextDriverContactId) {
                const driver = await Contact.findByPk(nextDriverContactId, { transaction });
                if (!driver || driver.userId !== existing.userId) {
                    throw new ApiError(HTTP_STATUS.BAD_REQUEST, EQUIPMENT_RENTAL_ERROR_MESSAGES.INVALID_DRIVER_CONTACT);
                }
            }

            const nextBillingUnit = payload.billingUnit ?? existing.billingUnit;
            const nextDurationMinutes = payload.durationMinutes !== undefined ? payload.durationMinutes : existing.durationMinutes;
            const nextQty = payload.qty !== undefined ? payload.qty : existing.qty !== null && existing.qty !== undefined ? Number(existing.qty) : null;
            const nextRate = payload.rate !== undefined ? payload.rate : existing.rate !== null && existing.rate !== undefined ? Number(existing.rate) : null;

            const shouldRecomputeTotal =
                payload.totalAmount !== undefined || payload.qty !== undefined || payload.durationMinutes !== undefined || payload.rate !== undefined || payload.billingUnit !== undefined;
            const totalCalc = shouldRecomputeTotal
                ? computeRentalTotalPaise({
                      billingUnit: nextBillingUnit,
                      durationMinutes: nextDurationMinutes,
                      qty: nextQty,
                      rate: nextRate,
                      explicitTotalAmount: payload.totalAmount,
                  })
                : {
                      totalPaise: toPaise(existing.totalAmount),
                      resolvedQty: nextQty,
                      resolvedDurationMinutes: nextDurationMinutes,
                  };

            const receivedPaise = toPaise(existing.receivedAmount);
            if (totalCalc.totalPaise < receivedPaise) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, EQUIPMENT_RENTAL_ERROR_MESSAGES.TOTAL_BELOW_RECEIVED);
            }

            const pendingPaise = Math.max(0, totalCalc.totalPaise - receivedPaise);
            const nextDriverFeeType = payload.driverFeeType ?? existing.driverFeeType;
            const nextDriverFeeRate =
                payload.driverFeeRate !== undefined ? payload.driverFeeRate : existing.driverFeeRate !== null && existing.driverFeeRate !== undefined ? Number(existing.driverFeeRate) : null;
            const explicitFee =
                payload.driverFeeAmount !== undefined
                    ? payload.driverFeeAmount
                    : !shouldRecomputeTotal && payload.driverFeeType === undefined && payload.driverFeeRate === undefined && payload.driverContactId === undefined
                      ? Number(existing.driverFeeAmount)
                      : undefined;

            const driverFee = computeDriverFeePaise({
                hasDriver: Boolean(nextDriverContactId),
                driverFeeType: nextDriverFeeType,
                driverFeeRate: nextDriverFeeRate,
                explicitDriverFeeAmount: explicitFee,
                totalPaise: totalCalc.totalPaise,
                billingUnit: nextBillingUnit,
                durationMinutes: totalCalc.resolvedDurationMinutes,
                qty: totalCalc.resolvedQty,
            });

            const cleanShareOverrides =
                payload.partnerShareOverrides !== undefined
                    ? await validatePartnerShareOverrides({
                          overrides: payload.partnerShareOverrides,
                          ownerUserId: existing.userId,
                          invalidContactMsg: EQUIPMENT_RENTAL_ERROR_MESSAGES.INVALID_PARTY_CONTACT,
                          sumMismatchMsg: EQUIPMENT_RENTAL_ERROR_MESSAGES.SHARE_OVERRIDES_MUST_TOTAL_100,
                          transaction,
                      })
                    : existing.partnerShareOverrides;

            await this.update(
                { id },
                {
                    farmYearId: nextFarmYearId,
                    equipmentId: nextEquipmentId,
                    attachedEquipmentId: nextAttachedId,
                    partyContactId: nextPartyContactId,
                    driverContactId: nextDriverContactId,
                    ...(payload.rentalDate !== undefined ? { rentalDate: toIsoDateOnly(payload.rentalDate) } : {}),
                    ...(payload.workTitle !== undefined ? { workTitle: payload.workTitle.trim() } : {}),
                    ...(payload.village !== undefined ? { village: normalizeOptionalString(payload.village) ?? null } : {}),
                    billingUnit: nextBillingUnit,
                    durationMinutes: totalCalc.resolvedDurationMinutes,
                    qty: totalCalc.resolvedQty,
                    rate: nextRate !== null ? fromPaise(toPaise(nextRate)) : null,
                    totalAmount: fromPaise(totalCalc.totalPaise),
                    pendingAmount: fromPaise(pendingPaise),
                    paymentStatus: computePaymentStatus(totalCalc.totalPaise, receivedPaise),
                    driverFeeType: driverFee.driverFeeType,
                    driverFeeRate: driverFee.driverFeeRate,
                    driverFeeAmount: fromPaise(driverFee.driverFeePaise),
                    partnerShareOverrides: cleanShareOverrides,
                    ...(payload.notes !== undefined ? { notes: normalizeOptionalString(payload.notes) ?? null } : {}),
                },
                { transaction, userId: actorUserId },
            );

            return { beforeSnapshot: before };
        });

        const reloaded = await this.getRentalById(id, actorUserId, isAdmin, true);

        await this.auditLogService.recordAudit({
            ownerUserId: beforeSnapshot.userId,
            actorUserId,
            entityType: AUDIT_ENTITY_TYPE.EQUIPMENT_RENTAL,
            entityId: id,
            action: AUDIT_ACTION.UPDATE,
            farmYearId: reloaded.farmYearId ?? null,
            beforeData: beforeSnapshot,
            afterData: reloaded,
            summary: `Updated equipment rental "${reloaded.workTitle}"`,
        });

        return reloaded;
    }

    async deleteRental(id: string, actorUserId: string, isAdmin: boolean): Promise<{ deletedCount: number }> {
        const { snapshot, deletedCount } = await sequelize.transaction(async (transaction) => {
            const existing = await this.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
            if (!existing) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, EQUIPMENT_RENTAL_ERROR_MESSAGES.NOT_FOUND);
            }
            if (!isAdmin && existing.userId !== actorUserId) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, EQUIPMENT_RENTAL_ERROR_MESSAGES.FORBIDDEN);
            }

            const existingSnapshot = existing.toJSON();
            await Payment.destroy({
                where: { targetType: PAYMENT_TARGET_TYPE.EQUIPMENT_RENTAL, targetId: id },
                transaction,
            });
            const count = await this.delete({ id }, { transaction, userId: actorUserId });

            return { snapshot: existingSnapshot, deletedCount: count };
        });

        if (deletedCount > 0) {
            await this.auditLogService.recordAudit({
                ownerUserId: snapshot.userId,
                actorUserId,
                entityType: AUDIT_ENTITY_TYPE.EQUIPMENT_RENTAL,
                entityId: id,
                action: AUDIT_ACTION.DELETE,
                farmYearId: snapshot.farmYearId ?? null,
                beforeData: snapshot,
                summary: `Deleted equipment rental "${snapshot.workTitle}" (₹${snapshot.totalAmount})`,
            });
        }

        return { deletedCount };
    }
}
