export type TPincodeLookupResponse = {
    pincode: string;
    state: string;
    stateCode?: string | null;
    district: string;
    taluka?: string | null;
    villages: Array<{
        name: string;
        type?: string;
        delivery?: boolean;
        division?: string;
        latitude?: number | null;
        longitude?: number | null;
    }>;
    source: string;
    fromCache: boolean;
};

export type TPincodeSearchItem = {
    pincode: string;
    name: string;
    district: string;
    state: string;
    stateCode?: string | null;
    latitude?: number | null;
    longitude?: number | null;
};

export type TAddressFields = {
    state?: string | null;
    district?: string | null;
    taluka?: string | null;
    village?: string | null;
};
