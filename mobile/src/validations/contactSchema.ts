import { z } from "zod";
import { CONTACT_TYPE } from "../constants";

const VALID_CONTACT_TYPES = Object.values(CONTACT_TYPE) as string[];

export const contactFormSchema = z.object({
    name: z.string().trim().min(1, "validation.contactNameRequired").max(120),
    contactType: z.string().refine((val) => VALID_CONTACT_TYPES.includes(val), "validation.contactTypeRequired"),
    phone: z
        .string()
        .trim()
        .refine((val) => val.length === 0 || /^[6-9]\d{9}$/.test(val), "validation.phoneInvalid"),
    village: z.string().trim().max(120),
    notes: z.string().trim().max(1000),
});

export type TContactFormValues = z.infer<typeof contactFormSchema>;
