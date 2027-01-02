import type { COMMON_STATUS, EQUIPMENT_CATEGORY } from "../constants/app";
import type { commonAttributes } from "./commonInterface";

export interface IEquipmentAttributes extends commonAttributes {
    id: string;
    userId: string;
    name: string;
    category: EQUIPMENT_CATEGORY;
    brandModel?: string | null;
    notes?: string | null;
    status: COMMON_STATUS;
}
