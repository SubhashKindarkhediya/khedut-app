import { z } from "zod";
import { AREA_UNIT, CROP_STATUS, SEASON_TYPE } from "../constants";

const VALID_SEASONS = Object.values(SEASON_TYPE) as string[];
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const cropFormSchema = z.object({
    farmId: z.string().trim().min(1, "validation.farmRequired"),
    seasons: z.array(z.string().refine((val) => VALID_SEASONS.includes(val))).min(1, "validation.seasonRequired"),
    cropCode: z.string().trim(),
    cropName: z.string().trim().min(1, "validation.cropNameRequired").max(120),
    variety: z.string().trim().max(120),
    areaValue: z
        .string()
        .trim()
        .refine((val) => {
            if (!val) {
                return true;
            }
            const parsed = Number(val);
            return !Number.isNaN(parsed) && parsed > 0;
        }, "validation.areaInvalid"),
    areaUnit: z.enum([AREA_UNIT.VIGHA, AREA_UNIT.ACRE, AREA_UNIT.HECTARE, AREA_UNIT.GUNTHA]),
    sowingDate: z
        .string()
        .trim()
        .refine((val) => !val || ISO_DATE_REGEX.test(val), "validation.dateInvalid"),
    harvestDate: z
        .string()
        .trim()
        .refine((val) => !val || ISO_DATE_REGEX.test(val), "validation.dateInvalid"),
    status: z.enum([CROP_STATUS.ACTIVE, CROP_STATUS.HARVESTED, CROP_STATUS.CLOSED]),
    isIntercrop: z.boolean(),
    parentCropId: z.string().trim(),
    notes: z.string().trim().max(1000),
});

export type TCropFormValues = z.infer<typeof cropFormSchema>;
