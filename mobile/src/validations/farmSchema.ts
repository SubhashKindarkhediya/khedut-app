import { z } from "zod";
import { AREA_UNIT, LAND_TYPE } from "../constants";

const VALID_LAND_TYPES = Object.values(LAND_TYPE) as string[];

export const farmFormSchema = z
    .object({
        name: z.string().trim().min(1, "validation.farmNameRequired").max(120),
        landType: z.string().refine((val) => VALID_LAND_TYPES.includes(val), "validation.landTypeRequired"),
        areaValue: z
            .string()
            .trim()
            .refine((val) => {
                const parsed = Number(val);
                return !Number.isNaN(parsed) && parsed > 0;
            }, "validation.areaInvalid"),
        areaUnit: z.enum([AREA_UNIT.VIGHA, AREA_UNIT.ACRE, AREA_UNIT.HECTARE, AREA_UNIT.GUNTHA]),
        pincode: z
            .string()
            .trim()
            .refine((val) => val.length === 0 || /^\d{6}$/.test(val), "validation.pincodeInvalid"),
        village: z.string().trim().max(120),
        taluka: z.string().trim().max(100),
        district: z.string().trim().max(100),
        state: z.string().trim().max(100),
        surveyNo: z.string().trim().max(100),
        khataNo: z.string().trim().max(100),
        notes: z.string().trim().max(1000),
        landownerContactId: z.string().trim(),
        landownerName: z.string().trim().max(120),
        landownerPhone: z
            .string()
            .trim()
            .refine((val) => val.length === 0 || /^[6-9]\d{9}$/.test(val), "validation.phoneInvalid"),
        yearlyRent: z
            .string()
            .trim()
            .refine((val) => {
                if (!val) {
                    return true;
                }
                const parsed = Number(val);
                return !Number.isNaN(parsed) && parsed >= 0;
            }, "validation.rentInvalid"),
    })
    .refine(
        (data) => {
            if (data.landType !== LAND_TYPE.LEASED) return true;
            const hasRent = Boolean(data.yearlyRent && Number(data.yearlyRent) > 0);
            if (!hasRent) return true;
            return Boolean(data.landownerContactId) || Boolean(data.landownerName);
        },
        {
            message: "validation.contactRequired",
            path: ["landownerName"],
        },
    );

export type TFarmFormValues = z.infer<typeof farmFormSchema>;
