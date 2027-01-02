import { Op, type WhereOptions } from "sequelize";
import { injectable } from "tsyringe";
import { COMMON_STATUS, CONTACT_TYPE, EQUIPMENT_EXPENSE_CATEGORY, EQUIPMENT_META_TYPE, HTTP_STATUS, PAYMENT_TARGET_TYPE, RENTAL_BILLING_UNIT } from "../../constants/app";
import { EQUIPMENT_REPORT_ERROR_MESSAGES, ERROR_MESSAGES } from "../../constants/errorMessages";
import { ApiError } from "../../helpers/apiError";
import { fromPaise, toPaise } from "../../helpers/moneyHelper";
import { normalizeOptionalString, toIsoDateOnly } from "../../helpers/utils";
import type { IEquipmentExpenseAttributes, IEquipmentRentalAttributes } from "../../interfaces";
import { UserEquipmentMetaModel } from "../../models/mongodb/userEquipmentMetaModel";
import { Contact } from "../../models/psql/contactModel";
import { EquipmentExpense } from "../../models/psql/equipmentExpenseModel";
import { Equipment } from "../../models/psql/equipmentModel";
import { EquipmentRental } from "../../models/psql/equipmentRentalModel";
import { FarmYear } from "../../models/psql/farmYearModel";
import { Payment } from "../../models/psql/paymentModel";
import type { TEquipmentReportFilterQuery } from "../../types";
import type { IEquipmentReportService } from "../Contracts/IEquipmentReportService";

interface IResolvedEquipmentContext {
    ownerUserId: string;
    farmYear: FarmYear | null;
    equipmentId: string | null;
    partyContactId: string | null;
    driverContactId: string | null;
    startDate: string | null;
    endDate: string | null;
}

@injectable()
export class EquipmentReportService implements IEquipmentReportService {
    private async resolveContext(query: TEquipmentReportFilterQuery, requesterUserId: string, isAdmin: boolean): Promise<IResolvedEquipmentContext> {
        const ownerUserId = isAdmin && query.userId ? query.userId : requesterUserId;
        if (!ownerUserId) {
            throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
        }

        const cleanYearId = normalizeOptionalString(query.farmYearId) ?? null;
        let farmYear: FarmYear | null = null;
        if (cleanYearId) {
            farmYear = await FarmYear.findByPk(cleanYearId);
            if (!farmYear || farmYear.userId !== ownerUserId) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, EQUIPMENT_REPORT_ERROR_MESSAGES.INVALID_FARM_YEAR);
            }
        }

        const cleanEquipmentId = normalizeOptionalString(query.equipmentId) ?? null;
        if (cleanEquipmentId) {
            const equipment = await Equipment.findByPk(cleanEquipmentId);
            if (!equipment || equipment.userId !== ownerUserId) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, EQUIPMENT_REPORT_ERROR_MESSAGES.INVALID_EQUIPMENT);
            }
        }

        const cleanPartyId = normalizeOptionalString(query.partyContactId) ?? null;
        if (cleanPartyId) {
            const contact = await Contact.findByPk(cleanPartyId);
            if (!contact || contact.userId !== ownerUserId) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, EQUIPMENT_REPORT_ERROR_MESSAGES.INVALID_CONTACT);
            }
        }

        const cleanDriverId = normalizeOptionalString(query.driverContactId) ?? null;
        if (cleanDriverId) {
            const driver = await Contact.findByPk(cleanDriverId);
            if (!driver || driver.userId !== ownerUserId) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, EQUIPMENT_REPORT_ERROR_MESSAGES.INVALID_CONTACT);
            }
        }

        const startDate = query.startDate ? toIsoDateOnly(query.startDate) : null;
        const endDate = query.endDate ? toIsoDateOnly(query.endDate) : null;

        return {
            ownerUserId,
            farmYear,
            equipmentId: cleanEquipmentId,
            partyContactId: cleanPartyId,
            driverContactId: cleanDriverId,
            startDate,
            endDate,
        };
    }

    private buildRentalWhere(ctx: IResolvedEquipmentContext): WhereOptions<IEquipmentRentalAttributes> {
        const where: WhereOptions<IEquipmentRentalAttributes> = { userId: ctx.ownerUserId };
        if (ctx.farmYear) {
            where.farmYearId = ctx.farmYear.id;
        }
        if (ctx.equipmentId) {
            where.equipmentId = ctx.equipmentId;
        }
        if (ctx.partyContactId) {
            where.partyContactId = ctx.partyContactId;
        }
        if (ctx.driverContactId) {
            where.driverContactId = ctx.driverContactId;
        }
        if (ctx.startDate || ctx.endDate) {
            const dateRange: Record<symbol, string> = {};
            if (ctx.startDate) dateRange[Op.gte] = ctx.startDate;
            if (ctx.endDate) dateRange[Op.lte] = ctx.endDate;
            Object.assign(where, { rentalDate: dateRange });
        }
        return where;
    }

    private buildExpenseWhere(ctx: IResolvedEquipmentContext): WhereOptions<IEquipmentExpenseAttributes> {
        const where: WhereOptions<IEquipmentExpenseAttributes> = { userId: ctx.ownerUserId };
        if (ctx.farmYear) {
            where.farmYearId = ctx.farmYear.id;
        }
        if (ctx.equipmentId) {
            where.equipmentId = ctx.equipmentId;
        }
        if (ctx.startDate || ctx.endDate) {
            const dateRange: Record<symbol, string> = {};
            if (ctx.startDate) dateRange[Op.gte] = ctx.startDate;
            if (ctx.endDate) dateRange[Op.lte] = ctx.endDate;
            Object.assign(where, { expenseDate: dateRange });
        }
        return where;
    }

    async getDashboardSummary(query: TEquipmentReportFilterQuery, requesterUserId: string, isAdmin: boolean): Promise<Record<string, unknown>> {
        const ctx = await this.resolveContext(query, requesterUserId, isAdmin);

        const driverPayoutWhere: Record<string, unknown> = {
            userId: ctx.ownerUserId,
            targetType: PAYMENT_TARGET_TYPE.EQUIPMENT_DRIVER,
        };
        if (ctx.farmYear) {
            driverPayoutWhere.farmYearId = ctx.farmYear.id;
        }
        if (ctx.driverContactId) {
            driverPayoutWhere.counterpartyContactId = ctx.driverContactId;
        }
        if (ctx.startDate || ctx.endDate) {
            const dateRange: Record<symbol, string> = {};
            if (ctx.startDate) dateRange[Op.gte] = ctx.startDate;
            if (ctx.endDate) dateRange[Op.lte] = ctx.endDate;
            driverPayoutWhere.paymentDate = dateRange;
        }

        const [equipmentsCount, rentals, expenses, driverPayouts] = await Promise.all([
            Equipment.count({ where: { userId: ctx.ownerUserId, ...(ctx.equipmentId ? { id: ctx.equipmentId } : {}) } }),
            EquipmentRental.findAll({ where: this.buildRentalWhere(ctx) }),
            EquipmentExpense.findAll({ where: this.buildExpenseWhere(ctx) }),
            Payment.findAll({ where: driverPayoutWhere, attributes: ["amount"] }),
        ]);

        let totalIncomePaise = 0;
        let receivedIncomePaise = 0;
        let pendingReceivePaise = 0;
        let driverTripFeesPaise = 0;
        let totalDurationMinutes = 0;

        for (const r of rentals) {
            totalIncomePaise += toPaise(r.totalAmount);
            receivedIncomePaise += toPaise(r.receivedAmount);
            pendingReceivePaise += toPaise(r.pendingAmount);
            driverTripFeesPaise += toPaise(r.driverFeeAmount);
            if (r.durationMinutes && r.durationMinutes > 0) {
                totalDurationMinutes += Number(r.durationMinutes);
            } else if (r.billingUnit === RENTAL_BILLING_UNIT.HOUR && r.qty && Number(r.qty) > 0) {
                totalDurationMinutes += Math.round(Number(r.qty) * 60);
            }
        }

        let runningExpPaise = 0;
        let driverSalaryPaise = 0;
        let expPaidPaise = 0;
        let expPendingPaise = 0;

        for (const e of expenses) {
            const amtPaise = toPaise(e.totalAmount);
            if (e.category === EQUIPMENT_EXPENSE_CATEGORY.DRIVER_SALARY) {
                driverSalaryPaise += amtPaise;
            } else {
                runningExpPaise += amtPaise;
            }
            expPaidPaise += toPaise(e.paidAmount);
            expPendingPaise += toPaise(e.pendingAmount);
        }

        const totalDriverCostPaise = driverTripFeesPaise + driverSalaryPaise;
        const totalAllExpensesPaise = runningExpPaise + totalDriverCostPaise;
        const totalDriverPayoutsPaise = driverPayouts.reduce((sum, p) => sum + toPaise(p.amount), 0);

        return {
            farmYear: ctx.farmYear ? { id: ctx.farmYear.id, label: ctx.farmYear.label, status: ctx.farmYear.status, isCurrent: ctx.farmYear.isCurrent } : null,
            filters: {
                equipmentId: ctx.equipmentId,
                startDate: ctx.startDate,
                endDate: ctx.endDate,
            },
            totals: {
                totalRentalIncome: fromPaise(totalIncomePaise),
                totalReceivedIncome: fromPaise(receivedIncomePaise),
                totalPendingReceive: fromPaise(pendingReceivePaise),
                totalRunningExpense: fromPaise(runningExpPaise),
                totalExpensePaid: fromPaise(expPaidPaise),
                totalExpensePending: fromPaise(expPendingPaise),
                totalDriverTripFees: fromPaise(driverTripFeesPaise),
                totalDriverSalary: fromPaise(driverSalaryPaise),
                totalDriverCost: fromPaise(totalDriverCostPaise),
                totalAllExpenses: fromPaise(totalAllExpensesPaise),
                netProfit: fromPaise(totalIncomePaise - totalAllExpensesPaise),
                totalDriverPayoutsGiven: fromPaise(totalDriverPayoutsPaise),
            },
            counts: {
                equipmentsCount,
                rentalsCount: rentals.length,
                expensesCount: expenses.length,
                totalDurationMinutes,
                totalHoursWorked: Number((totalDurationMinutes / 60).toFixed(2)),
            },
        };
    }

    async getByEquipmentReport(query: TEquipmentReportFilterQuery, requesterUserId: string, isAdmin: boolean): Promise<Record<string, unknown>> {
        const ctx = await this.resolveContext(query, requesterUserId, isAdmin);

        const [equipments, rentals, expenses] = await Promise.all([
            Equipment.findAll({
                where: { userId: ctx.ownerUserId, ...(ctx.equipmentId ? { id: ctx.equipmentId } : {}) },
                order: [["createdAt", "ASC"]],
            }),
            EquipmentRental.findAll({ where: this.buildRentalWhere(ctx) }),
            EquipmentExpense.findAll({ where: this.buildExpenseWhere(ctx) }),
        ]);

        const statsMap = new Map<
            string,
            {
                rentalsCount: number;
                attachedTripsCount: number;
                totalDurationMinutes: number;
                grossIncomePaise: number;
                receivedIncomePaise: number;
                pendingReceivePaise: number;
                runningExpPaise: number;
                driverTripFeesPaise: number;
                driverSalaryPaise: number;
            }
        >();

        const ensureStat = (id: string) => {
            let entry = statsMap.get(id);
            if (!entry) {
                entry = {
                    rentalsCount: 0,
                    attachedTripsCount: 0,
                    totalDurationMinutes: 0,
                    grossIncomePaise: 0,
                    receivedIncomePaise: 0,
                    pendingReceivePaise: 0,
                    runningExpPaise: 0,
                    driverTripFeesPaise: 0,
                    driverSalaryPaise: 0,
                };
                statsMap.set(id, entry);
            }
            return entry;
        };

        for (const r of rentals) {
            const st = ensureStat(r.equipmentId);
            st.rentalsCount += 1;
            st.grossIncomePaise += toPaise(r.totalAmount);
            st.receivedIncomePaise += toPaise(r.receivedAmount);
            st.pendingReceivePaise += toPaise(r.pendingAmount);
            st.driverTripFeesPaise += toPaise(r.driverFeeAmount);
            if (r.durationMinutes && r.durationMinutes > 0) {
                st.totalDurationMinutes += Number(r.durationMinutes);
            } else if (r.billingUnit === RENTAL_BILLING_UNIT.HOUR && r.qty && Number(r.qty) > 0) {
                st.totalDurationMinutes += Math.round(Number(r.qty) * 60);
            }
            if (r.attachedEquipmentId) {
                const attached = ensureStat(r.attachedEquipmentId);
                attached.attachedTripsCount += 1;
            }
        }

        for (const e of expenses) {
            const st = ensureStat(e.equipmentId);
            const amt = toPaise(e.totalAmount);
            if (e.category === EQUIPMENT_EXPENSE_CATEGORY.DRIVER_SALARY) {
                st.driverSalaryPaise += amt;
            } else {
                st.runningExpPaise += amt;
            }
        }

        const items = equipments.map((eq) => {
            const st = ensureStat(eq.id);
            const driverCostPaise = st.driverTripFeesPaise + st.driverSalaryPaise;
            const totalCostPaise = st.runningExpPaise + driverCostPaise;
            const netProfitPaise = st.grossIncomePaise - totalCostPaise;

            return {
                equipmentId: eq.id,
                name: eq.name,
                category: eq.category,
                brandModel: eq.brandModel,
                status: eq.status,
                rentalsCount: st.rentalsCount,
                attachedTripsCount: st.attachedTripsCount,
                totalDurationMinutes: st.totalDurationMinutes,
                totalHoursWorked: Number((st.totalDurationMinutes / 60).toFixed(2)),
                grossIncome: fromPaise(st.grossIncomePaise),
                receivedIncome: fromPaise(st.receivedIncomePaise),
                pendingReceive: fromPaise(st.pendingReceivePaise),
                runningExpense: fromPaise(st.runningExpPaise),
                driverTripFees: fromPaise(st.driverTripFeesPaise),
                driverSalary: fromPaise(st.driverSalaryPaise),
                driverCost: fromPaise(driverCostPaise),
                totalExpense: fromPaise(totalCostPaise),
                netProfit: fromPaise(netProfitPaise),
            };
        });

        const totalGross = items.reduce((s, x) => s + toPaise(x.grossIncome), 0);
        const totalExpense = items.reduce((s, x) => s + toPaise(x.totalExpense), 0);

        return {
            items,
            totals: {
                equipmentsCount: items.length,
                totalRentalIncome: fromPaise(totalGross),
                totalAllExpenses: fromPaise(totalExpense),
                netProfit: fromPaise(totalGross - totalExpense),
            },
        };
    }

    async getPartyLedger(query: TEquipmentReportFilterQuery, requesterUserId: string, isAdmin: boolean): Promise<Record<string, unknown>> {
        const ctx = await this.resolveContext(query, requesterUserId, isAdmin);

        const rentals = await EquipmentRental.findAll({
            where: this.buildRentalWhere(ctx),
            include: [
                { model: Contact, as: "partyContact", attributes: ["id", "name", "phone", "village", "contactType"], required: false },
                { model: Equipment, as: "equipment", attributes: ["id", "name", "category"], required: false },
            ],
            order: [
                ["rentalDate", "DESC"],
                ["createdAt", "DESC"],
            ],
        });

        const partyMap = new Map<
            string,
            {
                contactId: string;
                contactName: string;
                phone: string | null;
                village: string | null;
                totalBilledPaise: number;
                totalReceivedPaise: number;
                totalPendingPaise: number;
                items: Array<Record<string, unknown>>;
            }
        >();

        for (const r of rentals) {
            const c = (r as unknown as { partyContact?: Contact }).partyContact;
            const eq = (r as unknown as { equipment?: Equipment }).equipment;
            const partyId = r.partyContactId;

            let group = partyMap.get(partyId);
            if (!group) {
                group = {
                    contactId: partyId,
                    contactName: c?.name ?? "-",
                    phone: c?.phone ?? null,
                    village: c?.village ?? r.village ?? null,
                    totalBilledPaise: 0,
                    totalReceivedPaise: 0,
                    totalPendingPaise: 0,
                    items: [],
                };
                partyMap.set(partyId, group);
            }

            group.totalBilledPaise += toPaise(r.totalAmount);
            group.totalReceivedPaise += toPaise(r.receivedAmount);
            group.totalPendingPaise += toPaise(r.pendingAmount);
            group.items.push({
                id: r.id,
                rentalDate: r.rentalDate,
                workTitle: r.workTitle,
                equipmentId: r.equipmentId,
                equipmentName: eq?.name ?? null,
                billingUnit: r.billingUnit,
                durationMinutes: r.durationMinutes,
                qty: r.qty !== null && r.qty !== undefined ? Number(r.qty) : null,
                rate: r.rate !== null && r.rate !== undefined ? Number(r.rate) : null,
                totalAmount: Number(r.totalAmount),
                receivedAmount: Number(r.receivedAmount),
                pendingAmount: Number(r.pendingAmount),
                paymentStatus: r.paymentStatus,
            });
        }

        const parties = Array.from(partyMap.values())
            .map((g) => ({
                contactId: g.contactId,
                contactName: g.contactName,
                phone: g.phone,
                village: g.village,
                rentalsCount: g.items.length,
                totalBilled: fromPaise(g.totalBilledPaise),
                totalReceived: fromPaise(g.totalReceivedPaise),
                totalPending: fromPaise(g.totalPendingPaise),
                items: g.items,
            }))
            .sort((a, b) => b.totalPending - a.totalPending || b.totalBilled - a.totalBilled);

        const totalBilledPaise = parties.reduce((s, p) => s + toPaise(p.totalBilled), 0);
        const totalReceivedPaise = parties.reduce((s, p) => s + toPaise(p.totalReceived), 0);
        const totalPendingPaise = parties.reduce((s, p) => s + toPaise(p.totalPending), 0);

        return {
            parties,
            totals: {
                partiesCount: parties.length,
                totalBilled: fromPaise(totalBilledPaise),
                totalReceived: fromPaise(totalReceivedPaise),
                totalPending: fromPaise(totalPendingPaise),
            },
        };
    }

    async getDriverLedger(query: TEquipmentReportFilterQuery, requesterUserId: string, isAdmin: boolean): Promise<Record<string, unknown>> {
        const ctx = await this.resolveContext(query, requesterUserId, isAdmin);

        const rentalWhere: WhereOptions<IEquipmentRentalAttributes> = {
            ...this.buildRentalWhere(ctx),
            driverContactId: ctx.driverContactId ? ctx.driverContactId : { [Op.ne]: null },
        };

        const salaryWhere: WhereOptions<IEquipmentExpenseAttributes> = {
            ...this.buildExpenseWhere(ctx),
            category: EQUIPMENT_EXPENSE_CATEGORY.DRIVER_SALARY,
            ...(ctx.driverContactId ? { contactId: ctx.driverContactId } : {}),
        };

        const payoutWhere: Record<string, unknown> = {
            userId: ctx.ownerUserId,
            targetType: PAYMENT_TARGET_TYPE.EQUIPMENT_DRIVER,
        };
        if (ctx.farmYear) {
            payoutWhere.farmYearId = ctx.farmYear.id;
        }
        if (ctx.driverContactId) {
            payoutWhere.counterpartyContactId = ctx.driverContactId;
        }
        if (ctx.startDate || ctx.endDate) {
            const dateRange: Record<symbol, string> = {};
            if (ctx.startDate) dateRange[Op.gte] = ctx.startDate;
            if (ctx.endDate) dateRange[Op.lte] = ctx.endDate;
            payoutWhere.paymentDate = dateRange;
        }

        const [rentals, salaries, payouts, driverMetas, driverContacts] = await Promise.all([
            EquipmentRental.findAll({
                where: rentalWhere,
                include: [
                    { model: Equipment, as: "equipment", attributes: ["id", "name"], required: false },
                    { model: Contact, as: "partyContact", attributes: ["id", "name"], required: false },
                ],
                order: [["rentalDate", "DESC"]],
            }),
            EquipmentExpense.findAll({
                where: salaryWhere,
                include: [{ model: Equipment, as: "equipment", attributes: ["id", "name"], required: false }],
                order: [["expenseDate", "DESC"]],
            }),
            Payment.findAll({
                where: payoutWhere,
                order: [["paymentDate", "DESC"]],
            }),
            UserEquipmentMetaModel.find({
                ownerUserId: ctx.ownerUserId,
                metaType: EQUIPMENT_META_TYPE.DRIVER,
                isActive: COMMON_STATUS.ACTIVE,
                ...(ctx.equipmentId ? { equipmentId: ctx.equipmentId } : {}),
                ...(ctx.driverContactId ? { contactId: ctx.driverContactId } : {}),
            })
                .select("contactId")
                .lean(),
            !ctx.equipmentId
                ? Contact.findAll({
                      where: {
                          userId: ctx.ownerUserId,
                          contactType: CONTACT_TYPE.DRIVER,
                          status: COMMON_STATUS.ACTIVE,
                          isSelf: false,
                          ...(ctx.driverContactId ? { id: ctx.driverContactId } : {}),
                      },
                      attributes: ["id"],
                  })
                : Promise.resolve([]),
        ]);

        const driverIds = new Set<string>();
        for (const r of rentals) {
            if (r.driverContactId) driverIds.add(r.driverContactId);
        }
        for (const s of salaries) {
            if (s.contactId) driverIds.add(s.contactId);
        }
        for (const p of payouts) {
            if (p.counterpartyContactId) driverIds.add(p.counterpartyContactId);
        }
        for (const m of driverMetas) {
            if (m.contactId) driverIds.add(m.contactId);
        }
        for (const dc of driverContacts) {
            driverIds.add(dc.id);
        }

        const contacts = driverIds.size
            ? await Contact.findAll({
                  where: { id: { [Op.in]: Array.from(driverIds) } },
                  attributes: ["id", "name", "phone", "village"],
              })
            : [];
        const contactMap = new Map(contacts.map((c) => [c.id, c]));

        const driverBuckets = new Map<
            string,
            {
                tripFeesPaise: number;
                salaryEarnedPaise: number;
                salaryPaidDirectlyPaise: number;
                payoutsGivenPaise: number;
                trips: Array<Record<string, unknown>>;
                salaries: Array<Record<string, unknown>>;
                payouts: Array<Record<string, unknown>>;
            }
        >();

        const ensureBucket = (id: string) => {
            let b = driverBuckets.get(id);
            if (!b) {
                b = {
                    tripFeesPaise: 0,
                    salaryEarnedPaise: 0,
                    salaryPaidDirectlyPaise: 0,
                    payoutsGivenPaise: 0,
                    trips: [],
                    salaries: [],
                    payouts: [],
                };
                driverBuckets.set(id, b);
            }
            return b;
        };

        for (const dId of driverIds) {
            ensureBucket(dId);
        }

        for (const r of rentals) {
            if (!r.driverContactId) continue;
            const b = ensureBucket(r.driverContactId);
            b.tripFeesPaise += toPaise(r.driverFeeAmount);
            const eq = (r as unknown as { equipment?: Equipment }).equipment;
            const party = (r as unknown as { partyContact?: Contact }).partyContact;
            b.trips.push({
                id: r.id,
                rentalDate: r.rentalDate,
                workTitle: r.workTitle,
                equipmentName: eq?.name ?? null,
                partyName: party?.name ?? null,
                totalAmount: Number(r.totalAmount),
                driverFeeType: r.driverFeeType,
                driverFeeAmount: Number(r.driverFeeAmount),
            });
        }

        for (const s of salaries) {
            if (!s.contactId) continue;
            const b = ensureBucket(s.contactId);
            b.salaryEarnedPaise += toPaise(s.totalAmount);
            b.salaryPaidDirectlyPaise += toPaise(s.paidAmount);
            const eq = (s as unknown as { equipment?: Equipment }).equipment;
            b.salaries.push({
                id: s.id,
                expenseDate: s.expenseDate,
                title: s.title,
                equipmentName: eq?.name ?? null,
                totalAmount: Number(s.totalAmount),
                paidAmount: Number(s.paidAmount),
                pendingAmount: Number(s.pendingAmount),
                paymentStatus: s.paymentStatus,
            });
        }

        for (const p of payouts) {
            if (!p.counterpartyContactId) continue;
            const b = ensureBucket(p.counterpartyContactId);
            b.payoutsGivenPaise += toPaise(p.amount);
            b.payouts.push({
                id: p.id,
                paymentDate: p.paymentDate,
                amount: Number(p.amount),
                paymentMode: p.paymentMode,
                referenceNo: p.referenceNo,
                notes: p.notes,
            });
        }

        const drivers = Array.from(driverBuckets.entries()).map(([driverId, b]) => {
            const c = contactMap.get(driverId);
            const totalEarnedPaise = b.tripFeesPaise + b.salaryEarnedPaise;
            const totalPaidPaise = b.salaryPaidDirectlyPaise + b.payoutsGivenPaise;
            const balancePayablePaise = totalEarnedPaise - totalPaidPaise;

            return {
                driverContactId: driverId,
                driverName: c?.name ?? "-",
                phone: c?.phone ?? null,
                village: c?.village ?? null,
                tripsCount: b.trips.length,
                tripFeesEarned: fromPaise(b.tripFeesPaise),
                salaryEarned: fromPaise(b.salaryEarnedPaise),
                totalEarned: fromPaise(totalEarnedPaise),
                salaryPaidDirectly: fromPaise(b.salaryPaidDirectlyPaise),
                payoutsGiven: fromPaise(b.payoutsGivenPaise),
                totalPaid: fromPaise(totalPaidPaise),
                balancePayable: fromPaise(balancePayablePaise),
                trips: b.trips,
                salaries: b.salaries,
                payouts: b.payouts,
            };
        });

        const totalEarnedPaise = drivers.reduce((s, d) => s + toPaise(d.totalEarned), 0);
        const totalPaidPaise = drivers.reduce((s, d) => s + toPaise(d.totalPaid), 0);

        return {
            drivers,
            totals: {
                driversCount: drivers.length,
                totalEarned: fromPaise(totalEarnedPaise),
                totalPaid: fromPaise(totalPaidPaise),
                totalBalancePayable: fromPaise(totalEarnedPaise - totalPaidPaise),
            },
        };
    }
}
