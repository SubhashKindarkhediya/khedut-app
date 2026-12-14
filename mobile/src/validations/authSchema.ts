import { z } from "zod";

export const sendOtpSchema = z.object({
    phone: z
        .string()
        .trim()
        .regex(/^[6-9]\d{9}$/, "validation.phoneInvalid"),
});

export type TSendOtpFormValues = z.infer<typeof sendOtpSchema>;

export const verifyOtpSchema = z.object({
    otpCode: z
        .string()
        .trim()
        .regex(/^\d{6}$/, "validation.otpInvalid"),
});

export type TVerifyOtpFormValues = z.infer<typeof verifyOtpSchema>;

export const profileSetupSchema = z.object({
    name: z.string().trim().min(1, "validation.nameRequired"),
    pincode: z
        .string()
        .trim()
        .refine((val) => val.length === 0 || /^\d{6}$/.test(val), "validation.pincodeInvalid"),
    village: z.string().trim(),
    taluka: z.string().trim(),
    district: z.string().trim(),
    state: z.string().trim(),
    createFarmYear: z.boolean(),
    farmYearLabel: z.string().trim(),
});

export type TProfileSetupFormValues = z.infer<typeof profileSetupSchema>;
