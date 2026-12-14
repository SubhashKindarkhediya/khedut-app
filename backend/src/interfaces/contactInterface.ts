import type { COMMON_STATUS, CONTACT_TYPE } from "../constants/app";
import type { commonAttributes } from "./commonInterface";

export interface IContactAttributes extends commonAttributes {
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
