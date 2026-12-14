import type { Optional } from "sequelize";
import type { IContactAttributes } from "../interfaces/contactInterface";

export type TContactCreationAttributes = Optional<
    IContactAttributes,
    "id" | "countryCode" | "phone" | "contactType" | "village" | "notes" | "isSelf" | "linkedUserId" | "status" | "createdBy" | "updatedBy" | "deletedBy" | "createdAt" | "updatedAt" | "deletedAt"
>;

export type TContactUpdateAttributes = Partial<Omit<IContactAttributes, "id" | "userId" | "isSelf" | "createdBy" | "createdAt" | "updatedAt" | "deletedAt">>;
