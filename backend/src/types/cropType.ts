import type { Optional } from "sequelize";
import type { ICropAttributes } from "../interfaces/cropInterface";

export type TCropCreationAttributes = Optional<
    ICropAttributes,
    "id" | "cropCode" | "variety" | "areaValue" | "areaUnit" | "sowingDate" | "harvestDate" | "status" | "notes" | "createdBy" | "updatedBy" | "deletedBy" | "createdAt" | "updatedAt" | "deletedAt"
>;

export type TCropUpdateAttributes = Partial<Omit<ICropAttributes, "id" | "userId" | "createdBy" | "createdAt" | "updatedAt" | "deletedAt">>;
