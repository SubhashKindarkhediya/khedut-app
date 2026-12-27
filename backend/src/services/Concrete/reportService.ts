import { Op } from "sequelize";
import { injectable } from "tsyringe";
import { EXPENSE_ALLOCATION_SCOPE, HTTP_STATUS, PAYMENT_STATUS } from "../../constants/app";
import { ERROR_MESSAGES, REPORT_ERROR_MESSAGES } from "../../constants/errorMessages";
import { ApiError } from "../../helpers/apiError";
import { fromPaise, toPaise } from "../../helpers/moneyHelper";
import { normalizeOptionalString } from "../../helpers/utils";
import { Contact } from "../../models/psql/contactModel";
import { Crop } from "../../models/psql/cropModel";
import { ExpenseAllocation } from "../../models/psql/expenseAllocationModel";
import { Expense } from "../../models/psql/expenseModel";
import { Farm } from "../../models/psql/farmModel";
import { FarmYear } from "../../models/psql/farmYearModel";
import { IncomeAllocation } from "../../models/psql/incomeAllocationModel";
import { Income } from "../../models/psql/incomeModel";
import { Payment } from "../../models/psql/paymentModel";
import { PartnerSettlement } from "../../models/psql/settlementModel";
import type { TPartyLedgerQuery, TReportFilterQuery } from "../../types";
import type { IReportService } from "../Contracts/IReportService";

@injectable()
export class ReportService implements IReportService {
    private async resolveContext(query: TReportFilterQuery, requesterUserId: string, isAdmin: boolean) {
        const ownerUserId = isAdmin && query.userId ? query.userId : requesterUserId;
        if (!ownerUserId) {
            throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
        }

        const cleanFarmYearId = normalizeOptionalString(query.farmYearId) ?? null;
        let farmYear: FarmYear | null = null;
        if (cleanFarmYearId) {
            farmYear = await FarmYear.findByPk(cleanFarmYearId);
            if (!farmYear || farmYear.userId !== ownerUserId) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, REPORT_ERROR_MESSAGES.INVALID_FARM_YEAR);
            }
        } else {
            farmYear = await FarmYear.findOne({ where: { userId: ownerUserId, isCurrent: true } });
            if (!farmYear) {
                farmYear = await FarmYear.findOne({ where: { userId: ownerUserId }, order: [["startDate", "DESC"]] });
            }
        }

        const cleanFarmId = normalizeOptionalString(query.farmId) ?? null;
        if (cleanFarmId) {
            const farm = await Farm.findByPk(cleanFarmId);
            if (!farm || farm.userId !== ownerUserId) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, REPORT_ERROR_MESSAGES.INVALID_FARM);
            }
        }

        const cleanCropId = normalizeOptionalString(query.cropId) ?? null;
        if (cleanCropId) {
            const crop = await Crop.findByPk(cleanCropId);
            if (!crop || crop.userId !== ownerUserId) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, REPORT_ERROR_MESSAGES.INVALID_CROP);
            }
        }

        return {
            ownerUserId,
            farmYear,
            farmId: cleanFarmId,
            cropId: cleanCropId,
            seasonType: query.seasonType ?? null,
        };
    }

    private computeScopedPaymentPaise(totalPaise: number, paidOrReceivedPaise: number, allocPaise: number): { paid: number; pending: number } {
        if (totalPaise <= 0 || allocPaise <= 0) {
            return { paid: 0, pending: 0 };
        }
        if (allocPaise === totalPaise) {
            return { paid: paidOrReceivedPaise, pending: Math.max(0, totalPaise - paidOrReceivedPaise) };
        }
        const paid = Math.round((paidOrReceivedPaise * allocPaise) / totalPaise);
        const pending = Math.max(0, allocPaise - paid);
        return { paid, pending };
    }

    async getDashboardSummary(query: TReportFilterQuery, requesterUserId: string, isAdmin: boolean): Promise<Record<string, unknown>> {
        const ctx = await this.resolveContext(query, requesterUserId, isAdmin);
        const yearId = ctx.farmYear?.id ?? null;

        const [farmsCount, crops] = await Promise.all([
            Farm.count({ where: { userId: ctx.ownerUserId, ...(ctx.farmId ? { id: ctx.farmId } : {}) } }),
            Crop.findAll({
                where: {
                    userId: ctx.ownerUserId,
                    ...(yearId ? { farmYearId: yearId } : {}),
                    ...(ctx.farmId ? { farmId: ctx.farmId } : {}),
                    ...(ctx.seasonType
                        ? {
                              [Op.or]: [{ seasonType: ctx.seasonType }, { seasons: { [Op.contains]: [ctx.seasonType] } }],
                          }
                        : {}),
                    ...(ctx.cropId ? { id: ctx.cropId } : {}),
                },
            }),
        ]);

        const cropIds = crops.map((c) => c.id);
        const hasSubFilter = Boolean(ctx.seasonType || ctx.farmId || ctx.cropId);

        let totalExpPaise = 0;
        let paidExpPaise = 0;
        let pendingExpPaise = 0;
        let expensesCount = 0;

        let totalIncPaise = 0;
        let receivedIncPaise = 0;
        let pendingIncPaise = 0;
        let incomesCount = 0;

        if (!hasSubFilter) {
            const [expenses, incomes] = await Promise.all([
                Expense.findAll({ where: { userId: ctx.ownerUserId, ...(yearId ? { farmYearId: yearId } : {}) } }),
                Income.findAll({ where: { userId: ctx.ownerUserId, ...(yearId ? { farmYearId: yearId } : {}) } }),
            ]);

            expensesCount = expenses.length;
            incomesCount = incomes.length;

            for (const exp of expenses) {
                totalExpPaise += toPaise(exp.totalAmount);
                paidExpPaise += toPaise(exp.paidAmount);
                pendingExpPaise += toPaise(exp.pendingAmount);
            }
            for (const inc of incomes) {
                totalIncPaise += toPaise(inc.totalAmount);
                receivedIncPaise += toPaise(inc.receivedAmount);
                pendingIncPaise += toPaise(inc.pendingAmount);
            }
        } else {
            const expAllocs = cropIds.length
                ? await ExpenseAllocation.findAll({
                      where: { cropId: { [Op.in]: cropIds } },
                      include: [{ model: Expense, as: "expense", required: true }],
                  })
                : [];
            const seenExpIds = new Set<string>();
            for (const alloc of expAllocs) {
                const exp = (alloc as unknown as { expense: Expense }).expense;
                if (!exp) continue;
                seenExpIds.add(exp.id);
                const allocPaise = toPaise(alloc.allocatedAmount);
                const parts = this.computeScopedPaymentPaise(toPaise(exp.totalAmount), toPaise(exp.paidAmount), allocPaise);
                totalExpPaise += allocPaise;
                paidExpPaise += parts.paid;
                pendingExpPaise += parts.pending;
            }

            if (!ctx.seasonType && !ctx.cropId && ctx.farmId) {
                const genExps = await Expense.findAll({
                    where: { userId: ctx.ownerUserId, ...(yearId ? { farmYearId: yearId } : {}), farmId: ctx.farmId, allocationScope: EXPENSE_ALLOCATION_SCOPE.GENERAL },
                });
                for (const exp of genExps) {
                    seenExpIds.add(exp.id);
                    totalExpPaise += toPaise(exp.totalAmount);
                    paidExpPaise += toPaise(exp.paidAmount);
                    pendingExpPaise += toPaise(exp.pendingAmount);
                }
            }
            expensesCount = seenExpIds.size;

            const incAllocs = cropIds.length
                ? await IncomeAllocation.findAll({
                      where: { cropId: { [Op.in]: cropIds } },
                      include: [{ model: Income, as: "income", required: true }],
                  })
                : [];
            const seenIncIds = new Set<string>();
            for (const alloc of incAllocs) {
                const inc = (alloc as unknown as { income: Income }).income;
                if (!inc) continue;
                seenIncIds.add(inc.id);
                const allocPaise = toPaise(alloc.allocatedAmount);
                const parts = this.computeScopedPaymentPaise(toPaise(inc.totalAmount), toPaise(inc.receivedAmount), allocPaise);
                totalIncPaise += allocPaise;
                receivedIncPaise += parts.paid;
                pendingIncPaise += parts.pending;
            }

            if (!ctx.seasonType && !ctx.cropId && ctx.farmId) {
                const genIncs = await Income.findAll({
                    where: { userId: ctx.ownerUserId, ...(yearId ? { farmYearId: yearId } : {}), farmId: ctx.farmId, allocationScope: EXPENSE_ALLOCATION_SCOPE.GENERAL },
                });
                for (const inc of genIncs) {
                    seenIncIds.add(inc.id);
                    totalIncPaise += toPaise(inc.totalAmount);
                    receivedIncPaise += toPaise(inc.receivedAmount);
                    pendingIncPaise += toPaise(inc.pendingAmount);
                }
            }
            incomesCount = seenIncIds.size;
        }

        return {
            farmYear: ctx.farmYear ? { id: ctx.farmYear.id, label: ctx.farmYear.label, status: ctx.farmYear.status, isCurrent: ctx.farmYear.isCurrent } : null,
            filters: {
                farmId: ctx.farmId,
                seasonType: ctx.seasonType,
                cropId: ctx.cropId,
            },
            totals: {
                totalExpenses: fromPaise(totalExpPaise),
                totalPaidExpenses: fromPaise(paidExpPaise),
                totalPendingPay: fromPaise(pendingExpPaise),
                totalIncome: fromPaise(totalIncPaise),
                totalReceivedIncome: fromPaise(receivedIncPaise),
                totalPendingReceive: fromPaise(pendingIncPaise),
                netProfit: fromPaise(totalIncPaise - totalExpPaise),
                cashSurplus: fromPaise(receivedIncPaise - paidExpPaise),
            },
            counts: {
                farmsCount,
                cropsCount: crops.length,
                expensesCount,
                incomesCount,
            },
        };
    }

    async getCropProfitLoss(query: TReportFilterQuery, requesterUserId: string, isAdmin: boolean): Promise<Record<string, unknown>> {
        const ctx = await this.resolveContext(query, requesterUserId, isAdmin);
        const yearId = ctx.farmYear?.id ?? null;

        const crops = await Crop.findAll({
            where: {
                userId: ctx.ownerUserId,
                ...(yearId ? { farmYearId: yearId } : {}),
                ...(ctx.farmId ? { farmId: ctx.farmId } : {}),
                ...(ctx.seasonType
                    ? {
                          [Op.or]: [{ seasonType: ctx.seasonType }, { seasons: { [Op.contains]: [ctx.seasonType] } }],
                      }
                    : {}),
                ...(ctx.cropId ? { id: ctx.cropId } : {}),
            },
            include: [{ model: Farm, as: "farm", attributes: ["id", "name", "landType"] }],
            order: [["createdAt", "ASC"]],
        });

        const cropIds = crops.map((c) => c.id);

        const [expAllocs, incAllocs] = cropIds.length
            ? await Promise.all([
                  ExpenseAllocation.findAll({
                      where: { cropId: { [Op.in]: cropIds } },
                      include: [{ model: Expense, as: "expense", required: true }],
                  }),
                  IncomeAllocation.findAll({
                      where: { cropId: { [Op.in]: cropIds } },
                      include: [{ model: Income, as: "income", required: true }],
                  }),
              ])
            : [[], []];

        const expStats = new Map<string, { total: number; paid: number; pending: number }>();
        for (const alloc of expAllocs) {
            const exp = (alloc as unknown as { expense: Expense }).expense;
            if (!exp) continue;
            const allocPaise = toPaise(alloc.allocatedAmount);
            const parts = this.computeScopedPaymentPaise(toPaise(exp.totalAmount), toPaise(exp.paidAmount), allocPaise);
            const prev = expStats.get(alloc.cropId) ?? { total: 0, paid: 0, pending: 0 };
            prev.total += allocPaise;
            prev.paid += parts.paid;
            prev.pending += parts.pending;
            expStats.set(alloc.cropId, prev);
        }

        const incStats = new Map<string, { total: number; received: number; pending: number }>();
        for (const alloc of incAllocs) {
            const inc = (alloc as unknown as { income: Income }).income;
            if (!inc) continue;
            const allocPaise = toPaise(alloc.allocatedAmount);
            const parts = this.computeScopedPaymentPaise(toPaise(inc.totalAmount), toPaise(inc.receivedAmount), allocPaise);
            const prev = incStats.get(alloc.cropId) ?? { total: 0, received: 0, pending: 0 };
            prev.total += allocPaise;
            prev.received += parts.paid;
            prev.pending += parts.pending;
            incStats.set(alloc.cropId, prev);
        }

        const perCrop = crops.map((crop) => {
            const e = expStats.get(crop.id) ?? { total: 0, paid: 0, pending: 0 };
            const i = incStats.get(crop.id) ?? { total: 0, received: 0, pending: 0 };
            const profitPaise = i.total - e.total;
            const area = Number(crop.areaValue ?? 0);
            const farm = (crop as unknown as { farm?: { id: string; name: string; landType: string } }).farm;

            return {
                cropId: crop.id,
                cropCode: crop.cropCode,
                cropName: crop.cropName,
                seasonType: crop.seasonType,
                areaValue: area,
                areaUnit: crop.areaUnit,
                farmId: crop.farmId,
                farmName: farm?.name ?? null,
                totalExpense: fromPaise(e.total),
                paidExpense: fromPaise(e.paid),
                pendingExpense: fromPaise(e.pending),
                totalIncome: fromPaise(i.total),
                receivedIncome: fromPaise(i.received),
                pendingIncome: fromPaise(i.pending),
                netProfit: fromPaise(profitPaise),
                cashSurplus: fromPaise(i.received - e.paid),
                profitPerAreaUnit: area > 0 ? Number((fromPaise(profitPaise) / area).toFixed(2)) : null,
            };
        });

        const groupedMap = new Map<
            string,
            {
                groupKey: string;
                cropCode: string;
                cropName: string;
                cropsCount: number;
                totalArea: number;
                areaUnits: Set<string>;
                totalExpensePaise: number;
                totalIncomePaise: number;
                farmNames: Set<string>;
            }
        >();

        for (const item of perCrop) {
            const groupKey = item.cropCode !== "OTHER" ? item.cropCode : item.cropName.trim().toLowerCase();
            const existing = groupedMap.get(groupKey);
            const ePaise = toPaise(item.totalExpense);
            const iPaise = toPaise(item.totalIncome);

            if (existing) {
                existing.cropsCount += 1;
                existing.totalArea = Number((existing.totalArea + item.areaValue).toFixed(3));
                existing.areaUnits.add(item.areaUnit);
                existing.totalExpensePaise += ePaise;
                existing.totalIncomePaise += iPaise;
                if (item.farmName) existing.farmNames.add(item.farmName);
            } else {
                groupedMap.set(groupKey, {
                    groupKey,
                    cropCode: item.cropCode,
                    cropName: item.cropName,
                    cropsCount: 1,
                    totalArea: item.areaValue,
                    areaUnits: new Set([item.areaUnit]),
                    totalExpensePaise: ePaise,
                    totalIncomePaise: iPaise,
                    farmNames: new Set(item.farmName ? [item.farmName] : []),
                });
            }
        }

        const groupedByCropType = Array.from(groupedMap.values()).map((g) => ({
            groupKey: g.groupKey,
            cropCode: g.cropCode,
            cropName: g.cropName,
            cropsCount: g.cropsCount,
            totalArea: g.areaUnits.size === 1 ? g.totalArea : null,
            areaUnit: g.areaUnits.size === 1 ? Array.from(g.areaUnits)[0] : "MIXED",
            farms: Array.from(g.farmNames),
            totalExpense: fromPaise(g.totalExpensePaise),
            totalIncome: fromPaise(g.totalIncomePaise),
            netProfit: fromPaise(g.totalIncomePaise - g.totalExpensePaise),
        }));

        const [generalExpenses, generalIncomes] =
            !ctx.cropId && !ctx.seasonType
                ? await Promise.all([
                      Expense.findAll({
                          where: {
                              userId: ctx.ownerUserId,
                              ...(yearId ? { farmYearId: yearId } : {}),
                              ...(ctx.farmId ? { farmId: ctx.farmId } : {}),
                              allocationScope: EXPENSE_ALLOCATION_SCOPE.GENERAL,
                          },
                      }),
                      Income.findAll({
                          where: {
                              userId: ctx.ownerUserId,
                              ...(yearId ? { farmYearId: yearId } : {}),
                              ...(ctx.farmId ? { farmId: ctx.farmId } : {}),
                              allocationScope: EXPENSE_ALLOCATION_SCOPE.GENERAL,
                          },
                      }),
                  ])
                : [[], []];

        const generalExpensePaise = generalExpenses.reduce((acc, e) => acc + toPaise(e.totalAmount), 0);
        const generalIncomePaise = generalIncomes.reduce((acc, i) => acc + toPaise(i.totalAmount), 0);

        const cropExpTotalPaise = perCrop.reduce((acc, c) => acc + toPaise(c.totalExpense), 0);
        const cropIncTotalPaise = perCrop.reduce((acc, c) => acc + toPaise(c.totalIncome), 0);

        return {
            farmYear: ctx.farmYear ? { id: ctx.farmYear.id, label: ctx.farmYear.label } : null,
            perCrop,
            groupedByCropType,
            general: {
                expenseCount: generalExpenses.length,
                incomeCount: generalIncomes.length,
                totalExpense: fromPaise(generalExpensePaise),
                totalIncome: fromPaise(generalIncomePaise),
                netProfit: fromPaise(generalIncomePaise - generalExpensePaise),
            },
            overallTotals: {
                totalExpense: fromPaise(cropExpTotalPaise + generalExpensePaise),
                totalIncome: fromPaise(cropIncTotalPaise + generalIncomePaise),
                netProfit: fromPaise(cropIncTotalPaise + generalIncomePaise - (cropExpTotalPaise + generalExpensePaise)),
            },
        };
    }

    async getExpenseBreakdown(query: TReportFilterQuery, requesterUserId: string, isAdmin: boolean): Promise<Record<string, unknown>> {
        const ctx = await this.resolveContext(query, requesterUserId, isAdmin);
        const yearId = ctx.farmYear?.id ?? null;
        const categoryMap = new Map<string, { category: string; kind: string; totalPaise: number; paidPaise: number; pendingPaise: number; entryCount: number }>();

        const hasSubFilter = Boolean(ctx.seasonType || ctx.farmId || ctx.cropId);

        if (!hasSubFilter) {
            const expenses = await Expense.findAll({
                where: { userId: ctx.ownerUserId, ...(yearId ? { farmYearId: yearId } : {}) },
            });
            for (const exp of expenses) {
                const prev = categoryMap.get(exp.category) ?? { category: exp.category, kind: exp.kind, totalPaise: 0, paidPaise: 0, pendingPaise: 0, entryCount: 0 };
                prev.totalPaise += toPaise(exp.totalAmount);
                prev.paidPaise += toPaise(exp.paidAmount);
                prev.pendingPaise += toPaise(exp.pendingAmount);
                prev.entryCount += 1;
                categoryMap.set(exp.category, prev);
            }
        } else {
            const crops = await Crop.findAll({
                where: {
                    userId: ctx.ownerUserId,
                    ...(yearId ? { farmYearId: yearId } : {}),
                    ...(ctx.farmId ? { farmId: ctx.farmId } : {}),
                    ...(ctx.seasonType
                        ? {
                              [Op.or]: [{ seasonType: ctx.seasonType }, { seasons: { [Op.contains]: [ctx.seasonType] } }],
                          }
                        : {}),
                    ...(ctx.cropId ? { id: ctx.cropId } : {}),
                },
                attributes: ["id"],
            });
            const cropIds = crops.map((c) => c.id);
            const allocs = cropIds.length
                ? await ExpenseAllocation.findAll({
                      where: { cropId: { [Op.in]: cropIds } },
                      include: [{ model: Expense, as: "expense", required: true }],
                  })
                : [];

            for (const alloc of allocs) {
                const exp = (alloc as unknown as { expense: Expense }).expense;
                if (!exp) continue;
                const allocPaise = toPaise(alloc.allocatedAmount);
                const parts = this.computeScopedPaymentPaise(toPaise(exp.totalAmount), toPaise(exp.paidAmount), allocPaise);
                const prev = categoryMap.get(exp.category) ?? { category: exp.category, kind: exp.kind, totalPaise: 0, paidPaise: 0, pendingPaise: 0, entryCount: 0 };
                prev.totalPaise += allocPaise;
                prev.paidPaise += parts.paid;
                prev.pendingPaise += parts.pending;
                prev.entryCount += 1;
                categoryMap.set(exp.category, prev);
            }

            if (!ctx.seasonType && !ctx.cropId && ctx.farmId) {
                const genExps = await Expense.findAll({
                    where: {
                        userId: ctx.ownerUserId,
                        ...(yearId ? { farmYearId: yearId } : {}),
                        farmId: ctx.farmId,
                        allocationScope: EXPENSE_ALLOCATION_SCOPE.GENERAL,
                    },
                });
                for (const exp of genExps) {
                    const prev = categoryMap.get(exp.category) ?? { category: exp.category, kind: exp.kind, totalPaise: 0, paidPaise: 0, pendingPaise: 0, entryCount: 0 };
                    prev.totalPaise += toPaise(exp.totalAmount);
                    prev.paidPaise += toPaise(exp.paidAmount);
                    prev.pendingPaise += toPaise(exp.pendingAmount);
                    prev.entryCount += 1;
                    categoryMap.set(exp.category, prev);
                }
            }
        }

        const grandTotalPaise = Array.from(categoryMap.values()).reduce((acc, item) => acc + item.totalPaise, 0);
        const breakdown = Array.from(categoryMap.values())
            .sort((a, b) => b.totalPaise - a.totalPaise)
            .map((item) => ({
                category: item.category,
                kind: item.kind,
                entryCount: item.entryCount,
                totalAmount: fromPaise(item.totalPaise),
                paidAmount: fromPaise(item.paidPaise),
                pendingAmount: fromPaise(item.pendingPaise),
                percentage: grandTotalPaise > 0 ? Number(((item.totalPaise * 100) / grandTotalPaise).toFixed(2)) : 0,
            }));

        return {
            farmYear: ctx.farmYear ? { id: ctx.farmYear.id, label: ctx.farmYear.label } : null,
            grandTotal: fromPaise(grandTotalPaise),
            breakdown,
        };
    }

    async getPendingDues(query: TReportFilterQuery, requesterUserId: string, isAdmin: boolean): Promise<Record<string, unknown>> {
        const ctx = await this.resolveContext(query, requesterUserId, isAdmin);
        const cleanContactId = normalizeOptionalString(query.contactId) ?? null;

        const baseFilter = {
            userId: ctx.ownerUserId,
            ...(query.farmYearId && ctx.farmYear ? { farmYearId: ctx.farmYear.id } : {}),
            ...(cleanContactId ? { contactId: cleanContactId } : {}),
            paymentStatus: { [Op.in]: [PAYMENT_STATUS.UNPAID, PAYMENT_STATUS.PARTIAL] },
        };

        const [pendingExpenses, pendingIncomes] = await Promise.all([
            Expense.findAll({
                where: baseFilter,
                include: [
                    { model: Contact, as: "contact", attributes: ["id", "name", "phone", "contactType"], required: false },
                    ...(ctx.farmId ? [{ model: ExpenseAllocation, as: "allocations", attributes: ["farmId"], required: false }] : []),
                ],
                order: [["expenseDate", "ASC"]],
            }),
            Income.findAll({
                where: baseFilter,
                include: [
                    { model: Contact, as: "contact", attributes: ["id", "name", "phone", "contactType"], required: false },
                    ...(ctx.farmId ? [{ model: IncomeAllocation, as: "allocations", attributes: ["farmId"], required: false }] : []),
                ],
                order: [["incomeDate", "ASC"]],
            }),
        ]);

        const toPayMap = new Map<string, { contactId: string | null; contactName: string; phone: string | null; contactType: string | null; totalPendingPaise: number; items: unknown[] }>();
        let totalToPayPaise = 0;

        for (const exp of pendingExpenses) {
            if (ctx.farmId) {
                const allocs = (exp as unknown as { allocations?: Array<{ farmId: string }> }).allocations ?? [];
                if (exp.farmId !== ctx.farmId && !allocs.some((a) => a.farmId === ctx.farmId)) {
                    continue;
                }
            }
            const pendPaise = toPaise(exp.pendingAmount);
            if (pendPaise <= 0) continue;
            totalToPayPaise += pendPaise;

            const contact = (exp as unknown as { contact?: { id: string; name: string; phone: string | null; contactType: string } }).contact;
            const key = exp.contactId ?? "UNASSIGNED";
            const group = toPayMap.get(key) ?? {
                contactId: exp.contactId ?? null,
                contactName: contact?.name ?? "Unassigned",
                phone: contact?.phone ?? null,
                contactType: contact?.contactType ?? null,
                totalPendingPaise: 0,
                items: [],
            };
            group.totalPendingPaise += pendPaise;
            group.items.push({
                id: exp.id,
                date: exp.expenseDate,
                itemName: exp.itemName,
                category: exp.category,
                farmYearId: exp.farmYearId,
                farmId: exp.farmId ?? null,
                refType: exp.refType ?? null,
                refId: exp.refId ?? null,
                totalAmount: exp.totalAmount,
                paidAmount: exp.paidAmount,
                pendingAmount: exp.pendingAmount,
            });
            toPayMap.set(key, group);
        }

        const toReceiveMap = new Map<string, { contactId: string | null; contactName: string; phone: string | null; contactType: string | null; totalPendingPaise: number; items: unknown[] }>();
        let totalToReceivePaise = 0;

        for (const inc of pendingIncomes) {
            if (ctx.farmId) {
                const allocs = (inc as unknown as { allocations?: Array<{ farmId: string }> }).allocations ?? [];
                if (inc.farmId !== ctx.farmId && !allocs.some((a) => a.farmId === ctx.farmId)) {
                    continue;
                }
            }
            const pendPaise = toPaise(inc.pendingAmount);
            if (pendPaise <= 0) continue;
            totalToReceivePaise += pendPaise;

            const contact = (inc as unknown as { contact?: { id: string; name: string; phone: string | null; contactType: string } }).contact;
            const key = inc.contactId ?? "UNASSIGNED";
            const group = toReceiveMap.get(key) ?? {
                contactId: inc.contactId ?? null,
                contactName: contact?.name ?? "Unassigned",
                phone: contact?.phone ?? null,
                contactType: contact?.contactType ?? null,
                totalPendingPaise: 0,
                items: [],
            };
            group.totalPendingPaise += pendPaise;
            group.items.push({
                id: inc.id,
                date: inc.incomeDate,
                title: inc.title,
                category: inc.category,
                farmYearId: inc.farmYearId,
                farmId: inc.farmId ?? null,
                totalAmount: inc.totalAmount,
                receivedAmount: inc.receivedAmount,
                pendingAmount: inc.pendingAmount,
            });
            toReceiveMap.set(key, group);
        }

        return {
            totals: {
                totalToPay: fromPaise(totalToPayPaise),
                totalToReceive: fromPaise(totalToReceivePaise),
                netPendingBalance: fromPaise(totalToReceivePaise - totalToPayPaise),
            },
            toPay: Array.from(toPayMap.values())
                .sort((a, b) => b.totalPendingPaise - a.totalPendingPaise)
                .map((g) => ({
                    contactId: g.contactId,
                    contactName: g.contactName,
                    phone: g.phone,
                    contactType: g.contactType,
                    totalPending: fromPaise(g.totalPendingPaise),
                    items: g.items,
                })),
            toReceive: Array.from(toReceiveMap.values())
                .sort((a, b) => b.totalPendingPaise - a.totalPendingPaise)
                .map((g) => ({
                    contactId: g.contactId,
                    contactName: g.contactName,
                    phone: g.phone,
                    contactType: g.contactType,
                    totalPending: fromPaise(g.totalPendingPaise),
                    items: g.items,
                })),
        };
    }

    async getPartyLedger(query: TPartyLedgerQuery, requesterUserId: string, isAdmin: boolean): Promise<Record<string, unknown>> {
        const contact = await Contact.findByPk(query.contactId);
        if (!contact || (!isAdmin && contact.userId !== requesterUserId)) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, REPORT_ERROR_MESSAGES.INVALID_CONTACT);
        }

        const ownerUserId = contact.userId;
        const cleanFarmYearId = normalizeOptionalString(query.farmYearId) ?? null;
        if (cleanFarmYearId) {
            const farmYear = await FarmYear.findByPk(cleanFarmYearId);
            if (!farmYear || farmYear.userId !== ownerUserId) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, REPORT_ERROR_MESSAGES.INVALID_FARM_YEAR);
            }
        }

        const yearFilter = cleanFarmYearId ? { farmYearId: cleanFarmYearId } : {};

        const [expenses, incomes, payments, settlements] = await Promise.all([
            Expense.findAll({ where: { userId: ownerUserId, contactId: contact.id, ...yearFilter }, order: [["expenseDate", "ASC"]] }),
            Income.findAll({ where: { userId: ownerUserId, contactId: contact.id, ...yearFilter }, order: [["incomeDate", "ASC"]] }),
            Payment.findAll({
                where: {
                    userId: ownerUserId,
                    ...yearFilter,
                    [Op.or]: [{ counterpartyContactId: contact.id }, { partnerContactId: contact.id }],
                },
                order: [["paymentDate", "ASC"]],
            }),
            PartnerSettlement.findAll({
                where: {
                    userId: ownerUserId,
                    ...yearFilter,
                    [Op.or]: [{ fromContactId: contact.id }, { toContactId: contact.id }],
                },
                order: [["settledOn", "ASC"]],
            }),
        ]);

        const totalBilledAsSupplier = expenses.reduce((acc, e) => acc + toPaise(e.totalAmount), 0);
        const pendingToPayParty = expenses.reduce((acc, e) => acc + toPaise(e.pendingAmount), 0);
        const paidToSupplier = expenses.reduce((acc, e) => acc + toPaise(e.paidAmount), 0);

        const totalSoldAsBuyer = incomes.reduce((acc, i) => acc + toPaise(i.totalAmount), 0);
        const pendingToReceiveFromParty = incomes.reduce((acc, i) => acc + toPaise(i.pendingAmount), 0);
        const receivedFromBuyer = incomes.reduce((acc, i) => acc + toPaise(i.receivedAmount), 0);

        const partnerOutPaise = payments.filter((p) => p.partnerContactId === contact.id && p.direction === "OUT").reduce((acc, p) => acc + toPaise(p.amount), 0);
        const partnerInPaise = payments.filter((p) => p.partnerContactId === contact.id && p.direction === "IN").reduce((acc, p) => acc + toPaise(p.amount), 0);

        const settlementsPaid = settlements.filter((s) => s.fromContactId === contact.id).reduce((acc, s) => acc + toPaise(s.amount), 0);
        const settlementsReceived = settlements.filter((s) => s.toContactId === contact.id).reduce((acc, s) => acc + toPaise(s.amount), 0);

        const entries: Array<{ date: string; entryType: string; description: string; amount: number; status?: string }> = [
            ...expenses.map((e) => ({ date: e.expenseDate, entryType: "EXPENSE_BILL", description: e.itemName, amount: Number(e.totalAmount), status: e.paymentStatus })),
            ...incomes.map((i) => ({ date: i.incomeDate, entryType: "INCOME_SALE", description: i.title, amount: Number(i.totalAmount), status: i.paymentStatus })),
            ...payments.map((p) => ({
                date: p.paymentDate,
                entryType: p.counterpartyContactId === contact.id ? `PAYMENT_${p.direction}` : `PARTNER_CASH_${p.direction}`,
                description: p.notes ?? `${p.targetType} (${p.paymentMode})`,
                amount: Number(p.amount),
            })),
            ...settlements.map((s) => ({
                date: s.settledOn,
                entryType: s.fromContactId === contact.id ? "SETTLEMENT_PAID" : "SETTLEMENT_RECEIVED",
                description: s.notes ?? `Partner settlement (${s.paymentMode})`,
                amount: Number(s.amount),
            })),
        ].sort((a, b) => a.date.localeCompare(b.date));

        return {
            contact: {
                id: contact.id,
                name: contact.name,
                phone: contact.phone,
                contactType: contact.contactType,
                isSelf: contact.isSelf,
            },
            summary: {
                totalBilledAsSupplier: fromPaise(totalBilledAsSupplier),
                paidToSupplier: fromPaise(paidToSupplier),
                pendingToPayParty: fromPaise(pendingToPayParty),
                totalSoldAsBuyer: fromPaise(totalSoldAsBuyer),
                receivedFromBuyer: fromPaise(receivedFromBuyer),
                pendingToReceiveFromParty: fromPaise(pendingToReceiveFromParty),
                partnerPaidOutOfPocket: fromPaise(partnerOutPaise),
                partnerCollectedCash: fromPaise(partnerInPaise),
                settlementsPaid: fromPaise(settlementsPaid),
                settlementsReceived: fromPaise(settlementsReceived),
            },
            entries,
        };
    }
}
