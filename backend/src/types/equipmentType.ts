import type { Optional } from "sequelize";
import type { IEquipmentAttributes } from "../interfaces/equipmentInterface";

export type TEquipmentCreationAttributes = Optional<IEquipmentAttributes, "id" | "brandModel" | "notes" | "status" | "createdBy" | "updatedBy" | "deletedBy" | "createdAt" | "updatedAt" | "deletedAt">;

export type TEquipmentUpdateAttributes = Partial<Omit<IEquipmentAttributes, "id" | "userId" | "createdBy" | "createdAt" | "updatedAt" | "deletedAt">>;
