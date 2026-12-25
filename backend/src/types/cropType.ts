import type { Optional } from "sequelize";
import type { ICropAttributes } from "../interfaces/cropInterface";

export type TCropCreationAttributes = Optional<
    ICropAttributes,
    | "id"
    | "seasonType"
    | "seasons"
    | "cropCode"
    | "variety"
    | "areaValue"
    | "areaUnit"
    | "sowingDate"
    | "harvestDate"
    | "status"
    | "isIntercrop"
    | "parentCropId"
    | "notes"
    | "createdBy"
    | "updatedBy"
    | "deletedBy"
    | "createdAt"
    | "updatedAt"
    | "deletedAt"
>;

export type TCropUpdateAttributes = Partial<Omit<ICropAttributes, "id" | "userId" | "createdBy" | "createdAt" | "updatedAt" | "deletedAt">>;
