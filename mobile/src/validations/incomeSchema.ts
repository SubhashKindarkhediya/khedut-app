import { z } from "zod";
import { EXPENSE_ALLOCATION_SCOPE, EXPENSE_SPLIT_MODE, INCOME_CATEGORY, INCOME_KIND, ITEM_UNIT, PAYMENT_MODE } from "../constants";
import { toRupeePaise } from "./expenseSchema";

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const VALID_UNITS = Object.values(ITEM_UNIT) as string[];

export const incomeFormSchema = z
    .object({
        isEditMode: z.boolean(),
        farmYearId: z.string().trim(),
        farmId: z.string().trim(),
        incomeDate: z.string().trim().regex(ISO_DATE_REGEX, "validation.dateInvalid"),
        kind: z.enum([INCOME_KIND.CROP_SALE, INCOME_KIND.OTHER]),
        category: z.enum([INCOME_CATEGORY.CROP_SALE, INCOME_CATEGORY.BY_PRODUCT, INCOME_CATEGORY.GOVT_SUBSIDY, INCOME_CATEGORY.INSURANCE, INCOME_CATEGORY.RENT_OUT, INCOME_CATEGORY.OTHER]),
        allocationScope: z.enum([EXPENSE_ALLOCATION_SCOPE.SINGLE_CROP, EXPENSE_ALLOCATION_SCOPE.MULTI_CROP, EXPENSE_ALLOCATION_SCOPE.GENERAL]),
        splitMode: z.enum([EXPENSE_SPLIT_MODE.FULL, EXPENSE_SPLIT_MODE.PROPORTIONAL_AREA, EXPENSE_SPLIT_MODE.EQUAL, EXPENSE_SPLIT_MODE.CUSTOM, EXPENSE_SPLIT_MODE.NONE]),
        cropIds: z.array(z.string()),
        customAllocations: z.record(z.string(), z.string()),
        title: z.string().trim().min(1, "validation.incomeTitleRequired").max(160),
        qty: z.string().trim(),
        unit: z.string().refine((v) => v === "" || VALID_UNITS.includes(v)),
        rate: z.string().trim(),
        totalAmount: z.string().trim(),
        contactId: z.string().trim(),
        newBuyerName: z.string().trim().max(120),
        newBuyerPhone: z.string().trim(),
        paymentChoice: z.enum(["FULL", "PARTIAL", "UNPAID"]),
        receivedAmount: z.string().trim(),
        paymentMode: z.enum([PAYMENT_MODE.CASH, PAYMENT_MODE.UPI, PAYMENT_MODE.BANK, PAYMENT_MODE.CHEQUE]),
        receivedByContactId: z.string().trim(),
        paymentReferenceNo: z.string().trim().max(120),
        attachmentUrls: z.array(z.string().trim()).max(10),
        notes: z.string().trim().max(1000),
        hasFarmPartners: z.boolean(),
        partnerShareMode: z.enum(["", "PARTNERSHIP", "OWNER_ONLY", "PARTNER_ONLY"]),
        partnerOnlyContactId: z.string().trim(),
    })
    .superRefine((data, ctx) => {
        const qtyNum = data.qty ? Number(data.qty) : 0;
        const rateNum = data.rate ? Number(data.rate) : 0;

        if (data.qty && (!Number.isFinite(qtyNum) || qtyNum <= 0)) {
            ctx.addIssue({ code: "custom", path: ["qty"], message: "validation.qtyInvalid" });
        }
        if (data.rate && (!Number.isFinite(rateNum) || rateNum < 0)) {
            ctx.addIssue({ code: "custom", path: ["rate"], message: "validation.rateInvalid" });
        }

        const explicitTotalPaise = data.totalAmount ? toRupeePaise(data.totalAmount) : 0;
        const computedPaise = qtyNum > 0 && rateNum > 0 ? Math.round(qtyNum * rateNum * 100) : 0;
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
            if (!data.newBuyerName) {
                ctx.addIssue({ code: "custom", path: ["newBuyerName"], message: "validation.nameRequired" });
            }
            if (data.newBuyerPhone && !/^[6-9]\d{9}$/.test(data.newBuyerPhone)) {
                ctx.addIssue({ code: "custom", path: ["newBuyerPhone"], message: "validation.phoneInvalid" });
            }
        }

        if (!data.isEditMode) {
            let receivedPaise = 0;
            if (data.paymentChoice === "FULL") {
                receivedPaise = effectiveTotalPaise;
            } else if (data.paymentChoice === "PARTIAL") {
                receivedPaise = toRupeePaise(data.receivedAmount);
                if (receivedPaise <= 0 || receivedPaise > effectiveTotalPaise) {
                    ctx.addIssue({ code: "custom", path: ["receivedAmount"], message: "validation.receivedAmountInvalid" });
                }
            }

            const pendingPaise = Math.max(0, effectiveTotalPaise - receivedPaise);
            const hasBuyer = Boolean(data.contactId && data.contactId !== "__NEW__") || (data.contactId === "__NEW__" && Boolean(data.newBuyerName));
            if (data.kind === INCOME_KIND.CROP_SALE && pendingPaise > 0 && !hasBuyer) {
                ctx.addIssue({ code: "custom", path: ["contactId"], message: "validation.buyerRequiredForCredit" });
            }
        }

        if (data.hasFarmPartners && data.partnerShareMode === "PARTNER_ONLY" && !data.partnerOnlyContactId) {
            ctx.addIssue({ code: "custom", path: ["partnerOnlyContactId"], message: "validation.partnerRequired" });
        }
    });

export type TIncomeFormValues = z.infer<typeof incomeFormSchema>;
