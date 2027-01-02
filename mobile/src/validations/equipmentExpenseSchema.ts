import { z } from "zod";
import { EQUIPMENT_EXPENSE_CATEGORY, ITEM_UNIT, PAYMENT_MODE } from "../constants";
import { toRupeePaise } from "./expenseSchema";

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const VALID_CATEGORIES = Object.values(EQUIPMENT_EXPENSE_CATEGORY) as string[];
const VALID_UNITS = Object.values(ITEM_UNIT) as string[];

export const equipmentExpenseFormSchema = z
    .object({
        isEditMode: z.boolean(),
        farmYearId: z.string().trim(),
        equipmentId: z.string().trim().min(1, "validation.equipmentRequired"),
        category: z.string().refine((val) => VALID_CATEGORIES.includes(val), "validation.equipmentExpenseCategoryRequired"),
        expenseDate: z.string().trim().regex(ISO_DATE_REGEX, "validation.dateInvalid"),
        title: z.string().trim().min(1, "validation.itemNameRequired").max(160),
        qty: z.string().trim(),
        unit: z.string().refine((v) => v === "" || VALID_UNITS.includes(v)),
        rate: z.string().trim(),
        totalAmount: z.string().trim(),
        contactId: z.string().trim(),
        newContactName: z.string().trim().max(120),
        newContactPhone: z.string().trim(),
        paymentChoice: z.enum(["FULL", "PARTIAL", "UNPAID"]),
        paidAmount: z.string().trim(),
        paymentMode: z.enum([PAYMENT_MODE.CASH, PAYMENT_MODE.UPI, PAYMENT_MODE.BANK, PAYMENT_MODE.CHEQUE]),
        paidByContactId: z.string().trim(),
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

        if (data.category === EQUIPMENT_EXPENSE_CATEGORY.DRIVER_SALARY && !data.contactId) {
            ctx.addIssue({ code: "custom", path: ["contactId"], message: "validation.driverRequiredForSalary" });
        }

        if (!data.isEditMode && data.paymentChoice !== "FULL" && !data.contactId) {
            ctx.addIssue({ code: "custom", path: ["contactId"], message: "validation.contactRequired" });
        }

        if (data.contactId === "__NEW__") {
            if (!data.newContactName.trim()) {
                ctx.addIssue({ code: "custom", path: ["newContactName"], message: "validation.contactNameRequired" });
            }
            if (data.newContactPhone && !/^[6-9]\d{9}$/.test(data.newContactPhone)) {
                ctx.addIssue({ code: "custom", path: ["newContactPhone"], message: "validation.phoneInvalid" });
            }
        }

        if (!data.isEditMode && data.paymentChoice === "PARTIAL") {
            const paidPaise = toRupeePaise(data.paidAmount);
            if (!data.paidAmount || paidPaise < 0 || paidPaise > effectiveTotalPaise) {
                ctx.addIssue({ code: "custom", path: ["paidAmount"], message: "validation.paidAmountInvalid" });
            }
        }
    });

export type TEquipmentExpenseFormValues = z.infer<typeof equipmentExpenseFormSchema>;
