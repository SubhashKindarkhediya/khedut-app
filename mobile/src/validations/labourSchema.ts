import { z } from "zod";
import { EXPENSE_ALLOCATION_SCOPE, EXPENSE_SPLIT_MODE, PAYMENT_MODE, WAGE_TYPE } from "../constants";
import { toRupeePaise } from "./expenseSchema";

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const labourFormSchema = z
    .object({
        isEditMode: z.boolean(),
        farmYearId: z.string().trim(),
        farmId: z.string().trim(),
        workDate: z.string().trim().regex(ISO_DATE_REGEX, "validation.dateInvalid"),
        workTitle: z.string().trim().min(1, "validation.workTitleRequired").max(160),
        wageType: z.enum([WAGE_TYPE.DAILY, WAGE_TYPE.CONTRACT, WAGE_TYPE.MONTHLY]),
        workerCount: z.string().trim(),
        days: z.string().trim(),
        halfDayWorkerCount: z.string().trim(),
        halfDayCount: z.string().trim(),
        rate: z.string().trim(),
        totalAmount: z.string().trim(),
        allocationScope: z.enum([EXPENSE_ALLOCATION_SCOPE.SINGLE_CROP, EXPENSE_ALLOCATION_SCOPE.MULTI_CROP, EXPENSE_ALLOCATION_SCOPE.GENERAL]),
        splitMode: z.enum([EXPENSE_SPLIT_MODE.FULL, EXPENSE_SPLIT_MODE.PROPORTIONAL_AREA, EXPENSE_SPLIT_MODE.EQUAL, EXPENSE_SPLIT_MODE.CUSTOM, EXPENSE_SPLIT_MODE.NONE]),
        cropIds: z.array(z.string()),
        customAllocations: z.record(z.string(), z.string()),
        contactId: z.string().trim(),
        newWorkerName: z.string().trim().max(120),
        newWorkerPhone: z.string().trim(),
        paymentChoice: z.enum(["FULL", "PARTIAL", "UNPAID"]),
        paidAmount: z.string().trim(),
        paymentMode: z.enum([PAYMENT_MODE.CASH, PAYMENT_MODE.UPI, PAYMENT_MODE.BANK, PAYMENT_MODE.CHEQUE]),
        paidByContactId: z.string().trim(),
        paymentReferenceNo: z.string().trim().max(120),
        notes: z.string().trim().max(1000),
    })
    .superRefine((data, ctx) => {
        const workersNum = data.workerCount ? Number(data.workerCount) : 0;
        if (data.workerCount && (!Number.isInteger(workersNum) || workersNum < 0 || workersNum > 5000)) {
            ctx.addIssue({ code: "custom", path: ["workerCount"], message: "validation.workerCountInvalid" });
        }

        const halfWorkersNum = data.halfDayWorkerCount ? Number(data.halfDayWorkerCount) : 0;
        if (data.halfDayWorkerCount && (!Number.isInteger(halfWorkersNum) || halfWorkersNum < 0 || halfWorkersNum > 5000)) {
            ctx.addIssue({ code: "custom", path: ["halfDayWorkerCount"], message: "validation.workerCountInvalid" });
        }

        if (data.wageType === WAGE_TYPE.DAILY && workersNum + halfWorkersNum < 1) {
            ctx.addIssue({ code: "custom", path: ["workerCount"], message: "validation.workerCountInvalid" });
        }

        const daysNum = data.days ? Number(data.days) : 0;
        if (data.days && (!Number.isFinite(daysNum) || daysNum < 0)) {
            ctx.addIssue({ code: "custom", path: ["days"], message: "validation.daysInvalid" });
        }

        const halfDaysNum = data.halfDayCount ? Number(data.halfDayCount) : 0;
        if (data.halfDayCount && (!Number.isFinite(halfDaysNum) || halfDaysNum < 0)) {
            ctx.addIssue({ code: "custom", path: ["halfDayCount"], message: "validation.daysInvalid" });
        }

        const rateNum = data.rate ? Number(data.rate) : 0;
        if (data.rate && (!Number.isFinite(rateNum) || rateNum < 0)) {
            ctx.addIssue({ code: "custom", path: ["rate"], message: "validation.rateInvalid" });
        }

        const explicitTotalPaise = data.totalAmount ? toRupeePaise(data.totalAmount) : 0;
        const fullManDays = workersNum > 0 ? workersNum * (daysNum > 0 ? daysNum : 1) : 0;
        const halfManDays = halfWorkersNum > 0 ? halfWorkersNum * (halfDaysNum > 0 ? halfDaysNum : 1) * 0.5 : 0;
        const computedPaise = rateNum > 0 ? Math.round((fullManDays + halfManDays) * rateNum * 100) : 0;
        const effectiveTotalPaise = explicitTotalPaise > 0 ? explicitTotalPaise : computedPaise;

        if (effectiveTotalPaise <= 0) {
            ctx.addIssue({ code: "custom", path: ["totalAmount"], message: "validation.amountInvalid" });
        }

        if (data.allocationScope !== EXPENSE_ALLOCATION_SCOPE.GENERAL && data.cropIds.length === 0) {
            ctx.addIssue({ code: "custom", path: ["cropIds"], message: "validation.cropRequiredForExpense" });
        }

        if (data.allocationScope === EXPENSE_ALLOCATION_SCOPE.MULTI_CROP && data.cropIds.length > 1 && data.splitMode === EXPENSE_SPLIT_MODE.CUSTOM && effectiveTotalPaise > 0) {
            const allocSumPaise = data.cropIds.reduce((sum, cropId) => sum + toRupeePaise(data.customAllocations[cropId]), 0);
            if (allocSumPaise !== effectiveTotalPaise) {
                ctx.addIssue({ code: "custom", path: ["customAllocations"], message: "validation.allocationSumMismatch" });
            }
        }

        if (data.contactId === "__NEW__") {
            if (!data.newWorkerName) {
                ctx.addIssue({ code: "custom", path: ["newWorkerName"], message: "validation.nameRequired" });
            }
            if (data.newWorkerPhone && !/^[6-9]\d{9}$/.test(data.newWorkerPhone)) {
                ctx.addIssue({ code: "custom", path: ["newWorkerPhone"], message: "validation.phoneInvalid" });
            }
        }

        if (!data.isEditMode) {
            let paidPaise = 0;
            if (data.paymentChoice === "FULL") {
                paidPaise = effectiveTotalPaise;
            } else if (data.paymentChoice === "PARTIAL") {
                paidPaise = toRupeePaise(data.paidAmount);
                if (paidPaise <= 0 || paidPaise > effectiveTotalPaise) {
                    ctx.addIssue({ code: "custom", path: ["paidAmount"], message: "validation.paidAmountInvalid" });
                }
            }

            const pendingPaise = Math.max(0, effectiveTotalPaise - paidPaise);
            const hasWorker = Boolean(data.contactId && data.contactId !== "__NEW__") || (data.contactId === "__NEW__" && Boolean(data.newWorkerName));
            if (pendingPaise > 0 && !hasWorker) {
                ctx.addIssue({ code: "custom", path: ["contactId"], message: "validation.workerRequiredForCredit" });
            }
        }
    });

export type TLabourFormValues = z.infer<typeof labourFormSchema>;
