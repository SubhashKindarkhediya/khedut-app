import type { commonAttributes } from "./commonInterface";

export interface IPincodeOfficeItem {
    name: string;
    type?: string;
    delivery?: boolean;
    division?: string;
    latitude?: number | null;
    longitude?: number | null;
}

export interface IPincodeCacheAttributes extends commonAttributes {
    id?: string;
    pincode: string;
    state: string;
    stateCode?: string | null;
    district: string;
    taluka?: string | null;
    villages: IPincodeOfficeItem[];
    source: string;
    fetchedAt: Date;
}
