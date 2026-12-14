import { z } from "zod";

export const createFarmYearSchema = z.object({
    label: z.string().trim().min(2, "validation.farmYearRequired").max(30),
    startDate: z.string().trim().min(10),
    isCurrent: z.boolean(),
});

export type TCreateFarmYearFormValues = z.infer<typeof createFarmYearSchema>;
