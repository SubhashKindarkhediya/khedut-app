import type { Optional } from "sequelize";
import type { IOtpVerificationAttributes } from "../interfaces/otpVerificationInterface";

export type TOtpVerificationCreationAttributes = Optional<
    IOtpVerificationAttributes,
    "id" | "countryCode" | "otpCode" | "purpose" | "expiresAt" | "attempts" | "isVerified" | "verifiedAt" | "createdBy" | "updatedBy" | "deletedBy" | "createdAt" | "updatedAt" | "deletedAt"
>;

export type TOtpVerificationUpdateAttributes = Partial<Omit<IOtpVerificationAttributes, "id" | "createdBy" | "createdAt" | "updatedAt" | "deletedAt">>;
