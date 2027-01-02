import { z } from "zod";
import { COMMON_STATUS, EQUIPMENT_CATEGORY } from "../constants";

const VALID_CATEGORIES = Object.values(EQUIPMENT_CATEGORY) as string[];

export const equipmentFormSchema = z.object({
    name: z.string().trim().min(1, "validation.equipmentNameRequired").max(120),
    category: z.string().refine((val) => VALID_CATEGORIES.includes(val), "validation.equipmentCategoryRequired"),
    brandModel: z.string().trim().max(120),
    notes: z.string().trim().max(1000),
    status: z.enum([COMMON_STATUS.ACTIVE, COMMON_STATUS.INACTIVE]),
});

export type TEquipmentFormValues = z.infer<typeof equipmentFormSchema>;
