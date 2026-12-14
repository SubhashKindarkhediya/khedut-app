import type { APP_LANGUAGE, COMMON_STATUS, USER_TYPE } from "../constants/app";
import type { commonAttributes } from "./commonInterface";

export interface IUserAttributes extends commonAttributes {
    id: string;
    countryCode: string;
    phone: string;
    name?: string | null;
    language: APP_LANGUAGE;
    userType: USER_TYPE;
    village?: string | null;
    taluka?: string | null;
    district?: string | null;
    state?: string | null;
    pincode?: string | null;
    profileImage?: string | null;
    isProfileComplete: boolean;
    status: COMMON_STATUS;
    lastLoginAt?: Date | null;
}
