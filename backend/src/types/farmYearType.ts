import type { Optional } from "sequelize";
import type { IFarmYearAttributes } from "../interfaces/farmYearInterface";

export type TFarmYearCreationAttributes = Optional<IFarmYearAttributes, "id" | "endDate" | "isCurrent" | "status" | "createdBy" | "updatedBy" | "deletedBy" | "createdAt" | "updatedAt" | "deletedAt">;

export type TFarmYearUpdateAttributes = Partial<Omit<IFarmYearAttributes, "id" | "userId" | "createdBy" | "createdAt" | "updatedAt" | "deletedAt">>;
