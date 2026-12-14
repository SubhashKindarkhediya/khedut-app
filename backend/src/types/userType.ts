import type { Optional } from "sequelize";
import type { APP_LANGUAGE, COMMON_STATUS, USER_TYPE } from "../constants/app";
import type { IUserAttributes } from "../interfaces/userInterface";

export type TUserCreationAttributes = Optional<
    IUserAttributes,
    | "id"
    | "countryCode"
    | "name"
    | "language"
    | "userType"
    | "village"
    | "taluka"
    | "district"
    | "state"
    | "pincode"
    | "profileImage"
    | "isProfileComplete"
    | "status"
    | "lastLoginAt"
    | "createdBy"
    | "updatedBy"
    | "deletedBy"
    | "createdAt"
    | "updatedAt"
    | "deletedAt"
>;

export type TUserUpdateAttributes = Partial<Omit<IUserAttributes, "id" | "createdBy" | "createdAt" | "updatedAt" | "deletedAt">>;

export type TUserProfileUpdatePayload = {
    name?: string | null;
    language?: APP_LANGUAGE;
    village?: string | null;
    taluka?: string | null;
    district?: string | null;
    state?: string | null;
    pincode?: string | null;
    profileImage?: string | null;
};

export type TUserFilterQuery = {
    status?: COMMON_STATUS | COMMON_STATUS[];
    language?: APP_LANGUAGE | APP_LANGUAGE[];
    userType?: USER_TYPE | USER_TYPE[];
    search?: string;
};
