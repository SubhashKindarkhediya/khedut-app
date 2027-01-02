import { z } from "zod";
import { PAYMENT_MODE, RENTAL_BILLING_UNIT, RENTAL_DRIVER_FEE_TYPE } from "../constants";
import { toRupeePaise } from "./expenseSchema";

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const VALID_BILLING_UNITS = Object.values(RENTAL_BILLING_UNIT) as string[];

export const equipmentRentalFormSchema = z
    .object({
        isEditMode: z.boolean(),
        farmYearId: z.string().trim(),
        equipmentId: z.string().trim().min(1, "validation.equipmentRequired"),
        attachedEquipmentId: z.string().trim(),
        partyContactId: z.string().trim().min(1, "validation.partyRequired"),
        newPartyName: z.string().trim().max(120),
        newPartyPhone: z.string().trim(),
        driverContactId: z.string().trim(),
        newDriverName: z.string().trim().max(120),
        newDriverPhone: z.string().trim(),
        rentalDate: z.string().trim().regex(ISO_DATE_REGEX, "validation.dateInvalid"),
        workTitle: z.string().trim().min(1, "validation.rentalWorkRequired").max(160),
        village: z.string().trim().max(120),
        billingUnit: z.string().refine((val) => VALID_BILLING_UNITS.includes(val), "validation.billingUnitRequired"),
        hours: z.string().trim(),
        minutes: z.string().trim(),
        qty: z.string().trim(),
        rate: z.string().trim(),
        totalAmount: z.string().trim(),
        driverFeeType: z.enum([RENTAL_DRIVER_FEE_TYPE.NONE, RENTAL_DRIVER_FEE_TYPE.PERCENT, RENTAL_DRIVER_FEE_TYPE.FIXED_PER_UNIT, RENTAL_DRIVER_FEE_TYPE.FIXED_PER_TRIP]),
        driverFeeRate: z.string().trim(),
        paymentChoice: z.enum(["FULL", "PARTIAL", "UNPAID"]),
        receivedAmount: z.string().trim(),
        paymentMode: z.enum([PAYMENT_MODE.CASH, PAYMENT_MODE.UPI, PAYMENT_MODE.BANK, PAYMENT_MODE.CHEQUE]),
        receivedByContactId: z.string().trim(),
        notes: z.string().trim().max(1000),
    })
    .superRefine((data, ctx) => {
        if (data.partyContactId === "__NEW__") {
            if (!data.newPartyName.trim()) {
                ctx.addIssue({ code: "custom", path: ["newPartyName"], message: "validation.contactNameRequired" });
            }
            if (data.newPartyPhone && !/^[6-9]\d{9}$/.test(data.newPartyPhone)) {
                ctx.addIssue({ code: "custom", path: ["newPartyPhone"], message: "validation.phoneInvalid" });
            }
        }

        if (data.driverContactId === "__NEW__") {
            if (!data.newDriverName.trim()) {
                ctx.addIssue({ code: "custom", path: ["newDriverName"], message: "validation.contactNameRequired" });
            }
            if (data.newDriverPhone && !/^[6-9]\d{9}$/.test(data.newDriverPhone)) {
                ctx.addIssue({ code: "custom", path: ["newDriverPhone"], message: "validation.phoneInvalid" });
            }
        }

        const isHour = data.billingUnit === RENTAL_BILLING_UNIT.HOUR;
        const hrsNum = Number(data.hours || 0);
        const minsNum = Number(data.minutes || 0);
        const totalMins = isHour ? Math.round(hrsNum * 60 + minsNum) : 0;
        const qtyNum = isHour ? totalMins / 60 : Number(data.qty || 0);
        const rateNum = Number(data.rate || 0);

        if (!isHour && data.qty && (!Number.isFinite(qtyNum) || qtyNum <= 0)) {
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

        if (!data.isEditMode && data.paymentChoice === "PARTIAL") {
            const receivedPaise = toRupeePaise(data.receivedAmount);
            if (!data.receivedAmount || receivedPaise <= 0 || receivedPaise > effectiveTotalPaise) {
                ctx.addIssue({ code: "custom", path: ["receivedAmount"], message: "validation.receivedAmountInvalid" });
            }
        }
    });

export type TEquipmentRentalFormValues = z.infer<typeof equipmentRentalFormSchema>;
