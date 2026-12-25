import type { COMMON_STATUS, CONTACT_TYPE } from "../constants/app";
import type { ICommonTimestamps } from "./commonType";

export interface IContact extends ICommonTimestamps {
    id: string;
    userId: string;
    name: string;
    countryCode?: string | null;
    phone?: string | null;
    contactType: CONTACT_TYPE;
    village?: string | null;
    notes?: string | null;
    isSelf: boolean;
    linkedUserId?: string | null;
    status: COMMON_STATUS;
}

export interface ICreateContactPayload {
    name: string;
    countryCode?: string;
    phone?: string | null;
    contactType: CONTACT_TYPE;
    village?: string | null;
    notes?: string | null;
}

export interface IUpdateContactPayload {
    name?: string;
    countryCode?: string;
    phone?: string | null;
    contactType?: CONTACT_TYPE;
    village?: string | null;
    notes?: string | null;
    status?: COMMON_STATUS;
}
