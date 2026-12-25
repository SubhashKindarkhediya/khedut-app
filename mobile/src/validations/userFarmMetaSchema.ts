import { z } from "zod";
import { META_MEMBER_TYPE, META_RECORD_TYPE } from "../constants";

export const partnerMetaFormSchema = z
    .object({
        memberType: z.enum([META_MEMBER_TYPE.PARTNER, META_MEMBER_TYPE.LANDOWNER, META_MEMBER_TYPE.TENANT]),
        metaType: z.enum([META_RECORD_TYPE.MEMBERSHIP, META_RECORD_TYPE.LEASE]),
        contactId: z.string().trim(),
        contactName: z.string().trim().max(120),
        contactPhone: z
            .string()
            .trim()
            .refine((val) => val.length === 0 || /^[6-9]\d{9}$/.test(val), "validation.phoneInvalid"),
        areaScope: z.enum(["FULL", "PARTIAL"]),
        allocatedAreaValue: z
            .string()
            .trim()
            .refine((val) => {
                if (!val) return true;
                const num = Number(val);
                return !Number.isNaN(num) && num > 0;
            }, "validation.areaInvalid"),
        cropIds: z.array(z.string()),
        expenseSharePct: z
            .string()
            .trim()
            .refine((val) => {
                if (!val) {
                    return true;
                }
                const num = Number(val);
                return !Number.isNaN(num) && num >= 0 && num <= 100;
            }, "validation.percentInvalid"),
        incomeSharePct: z
            .string()
            .trim()
            .refine((val) => {
                if (!val) {
                    return true;
                }
                const num = Number(val);
                return !Number.isNaN(num) && num >= 0 && num <= 100;
            }, "validation.percentInvalid"),
        yearlyRent: z
            .string()
            .trim()
            .refine((val) => {
                if (!val) {
                    return true;
                }
                const num = Number(val);
                return !Number.isNaN(num) && num >= 0;
            }, "validation.rentInvalid"),
        sameExpIncShare: z.boolean(),
        shareLandRent: z.boolean(),
        labourShareMode: z.enum(["SHARED", "EXCLUDED", "PARTNER_FULL"]),
        selectedExpenseCategories: z.array(z.string()),
    })
    .refine((data) => Boolean(data.contactId) || Boolean(data.contactName), {
        message: "validation.contactRequired",
        path: ["contactName"],
    });

export type TPartnerMetaFormValues = z.infer<typeof partnerMetaFormSchema>;
