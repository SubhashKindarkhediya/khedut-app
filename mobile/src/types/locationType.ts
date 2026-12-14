export interface IPincodeOffice {
    name: string;
    type?: string;
    delivery?: boolean;
    division?: string;
    latitude?: number | null;
    longitude?: number | null;
}

export interface IPincodeLookupResponse {
    pincode: string;
    state: string;
    stateCode?: string | null;
    district: string;
    taluka?: string | null;
    villages: IPincodeOffice[];
    source: string;
    fromCache: boolean;
}
