import { z } from "zod";
import { EXPENSE_ALLOCATION_SCOPE, EXPENSE_CATEGORY, EXPENSE_KIND, EXPENSE_SPLIT_MODE, ITEM_UNIT, PAYMENT_MODE } from "../constants";

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const VALID_UNITS = Object.values(ITEM_UNIT) as string[];

export const toRupeePaise = (raw?: string | number | null): number => {
    const numeric = typeof raw === "string" ? Number(raw.trim()) : Number(raw ?? 0);
    if (!Number.isFinite(numeric)) {
        return 0;
    }
    return Math.round(numeric * 100);
};

export const expenseFormSchema = z
    .object({
        isEditMode: z.boolean(),
        farmYearId: z.string().trim(),
        farmId: z.string().trim(),
        expenseDate: z.string().trim().regex(ISO_DATE_REGEX, "validation.dateInvalid"),
        kind: z.enum([EXPENSE_KIND.PURCHASE, EXPENSE_KIND.OTHER]),
        category: z.enum([
            EXPENSE_CATEGORY.SEED,
            EXPENSE_CATEGORY.FERTILIZER,
            EXPENSE_CATEGORY.PESTICIDE,
            EXPENSE_CATEGORY.EQUIPMENT,
            EXPENSE_CATEGORY.LABOUR,
            EXPENSE_CATEGORY.DIESEL,
            EXPENSE_CATEGORY.RENT,
            EXPENSE_CATEGORY.ELECTRICITY,
            EXPENSE_CATEGORY.LAND_RENT,
            EXPENSE_CATEGORY.TRANSPORT,
            EXPENSE_CATEGORY.OTHER,
        ]),
        allocationScope: z.enum([EXPENSE_ALLOCATION_SCOPE.SINGLE_CROP, EXPENSE_ALLOCATION_SCOPE.MULTI_CROP, EXPENSE_ALLOCATION_SCOPE.GENERAL]),
        splitMode: z.enum([EXPENSE_SPLIT_MODE.FULL, EXPENSE_SPLIT_MODE.PROPORTIONAL_AREA, EXPENSE_SPLIT_MODE.EQUAL, EXPENSE_SPLIT_MODE.CUSTOM, EXPENSE_SPLIT_MODE.NONE]),
        cropIds: z.array(z.string()),
        customAllocations: z.record(z.string(), z.string()),
        itemName: z.string().trim().min(1, "validation.itemNameRequired").max(160),
        qty: z.string().trim(),
        unit: z.string().refine((v) => v === "" || VALID_UNITS.includes(v)),
        rate: z.string().trim(),
        totalAmount: z.string().trim(),
        contactId: z.string().trim(),
        newShopName: z.string().trim().max(120),
        newShopPhone: z.string().trim(),
        paymentChoice: z.enum(["FULL", "PARTIAL", "UNPAID"]),
        paidAmount: z.string().trim(),
        paymentMode: z.enum([PAYMENT_MODE.CASH, PAYMENT_MODE.UPI, PAYMENT_MODE.BANK, PAYMENT_MODE.CHEQUE]),
        paidByContactId: z.string().trim(),
        paymentReferenceNo: z.string().trim().max(120),
        attachmentUrls: z.array(z.string().trim()).max(10),
        notes: z.string().trim().max(1000),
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
            if (!data.newShopName) {
                ctx.addIssue({ code: "custom", path: ["newShopName"], message: "validation.nameRequired" });
            }
            if (data.newShopPhone && !/^[6-9]\d{9}$/.test(data.newShopPhone)) {
                ctx.addIssue({ code: "custom", path: ["newShopPhone"], message: "validation.phoneInvalid" });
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
            const hasShop = Boolean(data.contactId && data.contactId !== "__NEW__") || (data.contactId === "__NEW__" && Boolean(data.newShopName));
            if (data.kind === EXPENSE_KIND.PURCHASE && pendingPaise > 0 && !hasShop) {
                ctx.addIssue({ code: "custom", path: ["contactId"], message: "validation.shopRequiredForCredit" });
            }
        }
    });

export type TExpenseFormValues = z.infer<typeof expenseFormSchema>;
