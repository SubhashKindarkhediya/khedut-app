import type { Optional } from "sequelize";
import type { IFarmAttributes } from "../interfaces/farmInterface";

export type TFarmCreationAttributes = Optional<
    IFarmAttributes,
    | "id"
    | "landType"
    | "areaUnit"
    | "pincode"
    | "state"
    | "district"
    | "taluka"
    | "village"
    | "surveyNo"
    | "khataNo"
    | "notes"
    | "closedFarmYearIds"
    | "status"
    | "createdBy"
    | "updatedBy"
    | "deletedBy"
    | "createdAt"
    | "updatedAt"
    | "deletedAt"
>;

export type TFarmUpdateAttributes = Partial<Omit<IFarmAttributes, "id" | "userId" | "createdBy" | "createdAt" | "updatedAt" | "deletedAt">>;
