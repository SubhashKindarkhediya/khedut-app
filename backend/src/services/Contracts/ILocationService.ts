import type { FilterQuery, Model } from "mongoose";
import type { IPincodeCacheAttributes } from "../../interfaces";
import type { TAddressFields, TFilterReqData, TPincodeLookupResponse, TPincodeSearchItem } from "../../types";
import type { IMongooseCommonService, IMongooseFindOptions } from "./IMongooseCommonService";

export interface ILocationService extends IMongooseCommonService<IPincodeCacheAttributes> {
    getFilter(reqData: TFilterReqData<IPincodeCacheAttributes>): {
        filter: FilterQuery<IPincodeCacheAttributes>;
        options: IMongooseFindOptions<IPincodeCacheAttributes>;
    };
    lookupByPincode(pincode: string): Promise<TPincodeLookupResponse>;
    searchOffices(query: string, state?: string, district?: string, limit?: number): Promise<TPincodeSearchItem[]>;
    resolveAddressFromPincode(pincode?: string | null, current?: TAddressFields): Promise<TAddressFields>;
}

export type TPincodeCacheModel = Model<IPincodeCacheAttributes>;
