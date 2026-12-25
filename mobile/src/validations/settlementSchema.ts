import { z } from "zod";
import { PAYMENT_MODE } from "../constants";
import { toRupeePaise } from "./expenseSchema";

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const settlementFormSchema = z
    .object({
        fromContactId: z.string().trim().min(1, "validation.contactRequired"),
        toContactId: z.string().trim().min(1, "validation.contactRequired"),
        amount: z.string().trim(),
        settledOn: z.string().trim().regex(ISO_DATE_REGEX, "validation.dateInvalid"),
        paymentMode: z.enum([PAYMENT_MODE.CASH, PAYMENT_MODE.UPI, PAYMENT_MODE.BANK, PAYMENT_MODE.CHEQUE]),
        referenceNo: z.string().trim().max(120),
        notes: z.string().trim().max(1000),
    })
    .superRefine((data, ctx) => {
        if (data.fromContactId && data.toContactId && data.fromContactId === data.toContactId) {
            ctx.addIssue({ code: "custom", path: ["toContactId"], message: "validation.samePartnerInvalid" });
        }
        if (toRupeePaise(data.amount) <= 0) {
            ctx.addIssue({ code: "custom", path: ["amount"], message: "validation.amountInvalid" });
        }
    });

export type TSettlementFormValues = z.infer<typeof settlementFormSchema>;
