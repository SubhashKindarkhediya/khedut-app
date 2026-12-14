import type { FilterQuery, Model } from "mongoose";
import { injectable } from "tsyringe";
import { logger } from "../../configs/logger";
import { HTTP_STATUS } from "../../constants/app";
import { LOCATION_ERROR_MESSAGES } from "../../constants/errorMessages";
import { ApiError } from "../../helpers/apiError";
import { normalizeToArray } from "../../helpers/utils";
import type { IPincodeCacheAttributes, IPincodeOfficeItem } from "../../interfaces";
import { PincodeCacheModel } from "../../models/mongodb/pincodeCacheModel";
import type { TAddressFields, TFilterReqData, TPincodeLookupResponse, TPincodeSearchItem } from "../../types";
import type { ILocationService } from "../Contracts/ILocationService";
import type { IMongooseFindOptions } from "../Contracts/IMongooseCommonService";
import { MongooseCommonService } from "./mongooseCommonService";

interface IDharunOfficeRaw {
    name?: string;
    type?: string;
    delivery?: boolean;
    division?: string;
    district?: string;
    stateCode?: string;
    state?: string;
    pincode?: string;
    latitude?: number;
    longitude?: number;
}

interface IDharunPincodeResponse {
    data?: {
        pincode?: string;
        district?: string;
        stateCode?: string;
        state?: string;
        offices?: IDharunOfficeRaw[];
    };
}

interface IDharunSearchResponse {
    data?: IDharunOfficeRaw[];
}

interface IIndiaPostOfficeRaw {
    Name?: string;
    BranchType?: string;
    DeliveryStatus?: string;
    Division?: string;
    Block?: string;
    District?: string;
    State?: string;
}

interface IIndiaPostResponseItem {
    Status?: string;
    PostOffice?: IIndiaPostOfficeRaw[] | null;
}

const cleanTalukaValue = (value?: string | null): string | null => {
    const trimmed = String(value || "").trim();
    if (!trimmed || trimmed.toUpperCase() === "NA" || trimmed.toUpperCase() === "N/A") {
        return null;
    }
    return trimmed;
};

const cleanVillageName = (value?: string | null): string => {
    let cleaned = String(value || "").trim();
    if (!cleaned) {
        return "";
    }

    // Strip India Post office suffixes (e.g. "Jasdan S.O", "Atkot B.O.", "Gondal H.O", "Rajkot SO")
    cleaned = cleaned
        .replace(/\(\s*(?:E\.?D\.?S\.?O\.?|E\.?D\.?B\.?O\.?|G\.?P\.?O\.?|M\.?D\.?G\.?|S\.?O\.?|B\.?O\.?|H\.?O\.?)\s*\)/gi, " ")
        .replace(/\b(?:Sub|Branch|Head|Extra\s+Departmental)\s+(?:Post\s+)?Office\b/gi, " ")
        .replace(/(?:^|\s)(?:E\.?D\.?S\.?O\.?|E\.?D\.?B\.?O\.?|G\.?P\.?O\.?|M\.?D\.?G\.?|S\.?O\.?|B\.?O\.?|H\.?O\.?)(?=\s|$)/gi, " ")
        .replace(/\s+/g, " ")
        .replace(/^[-,.\s]+|[-,.\s]+$/g, "")
        .trim();

    return cleaned;
};

const mergeAndCleanVillages = (dharunOffices: IDharunOfficeRaw[] = [], indiaPostOffices: IIndiaPostOfficeRaw[] = []): IPincodeOfficeItem[] => {
    const mergedMap = new Map<string, IPincodeOfficeItem>();

    const addOffice = (item: IPincodeOfficeItem): void => {
        const cleanedName = cleanVillageName(item.name);
        if (!cleanedName) {
            return;
        }
        const key = cleanedName.toLowerCase();
        const existing = mergedMap.get(key);

        if (!existing) {
            mergedMap.set(key, {
                ...item,
                name: cleanedName,
            });
            return;
        }

        mergedMap.set(key, {
            ...existing,
            type: existing.type || item.type,
            delivery: existing.delivery ?? item.delivery,
            division: existing.division || item.division,
            latitude: existing.latitude ?? item.latitude ?? null,
            longitude: existing.longitude ?? item.longitude ?? null,
        });
    };

    for (const office of dharunOffices) {
        addOffice({
            name: office.name || "",
            type: office.type,
            delivery: office.delivery,
            division: office.division,
            latitude: office.latitude ?? null,
            longitude: office.longitude ?? null,
        });
    }

    for (const office of indiaPostOffices) {
        addOffice({
            name: office.Name || "",
            type: office.BranchType,
            delivery: office.DeliveryStatus === "Delivery",
            division: office.Division,
            latitude: null,
            longitude: null,
        });
    }

    return Array.from(mergedMap.values());
};

@injectable()
export class LocationService extends MongooseCommonService<IPincodeCacheAttributes> implements ILocationService {
    constructor() {
        super(PincodeCacheModel as unknown as Model<IPincodeCacheAttributes>);
    }

    getFilter(reqData: TFilterReqData<IPincodeCacheAttributes>): {
        filter: FilterQuery<IPincodeCacheAttributes>;
        options: IMongooseFindOptions<IPincodeCacheAttributes>;
    } {
        const filter: FilterQuery<IPincodeCacheAttributes> = {};

        if (reqData.pincode !== undefined) {
            filter.pincode = { $in: normalizeToArray(reqData.pincode) };
        }

        if (reqData.state !== undefined) {
            filter.state = { $in: normalizeToArray(reqData.state) };
        }

        if (reqData.district !== undefined) {
            filter.district = { $in: normalizeToArray(reqData.district) };
        }

        if (reqData.taluka !== undefined) {
            filter.taluka = { $in: normalizeToArray(reqData.taluka) };
        }

        if (typeof reqData.search === "string" && reqData.search.trim().length > 0) {
            const regex = new RegExp(reqData.search.trim(), "i");
            filter.$or = [{ pincode: regex }, { state: regex }, { district: regex }, { taluka: regex }];
        }

        const options: IMongooseFindOptions<IPincodeCacheAttributes> = {
            sort: reqData.sort ?? reqData.order,
            ...(reqData.page !== undefined ? { page: Number(reqData.page) } : {}),
            ...(reqData.limit !== undefined ? { limit: Number(reqData.limit) } : {}),
        };

        return { filter, options };
    }

    private async fetchFromDharun(pincode: string): Promise<IDharunPincodeResponse["data"] | null> {
        const response = await fetch(`https://api.dharun.dev/v1/pincode/${encodeURIComponent(pincode)}`, {
            signal: AbortSignal.timeout(5000),
        });
        if (!response.ok) {
            return null;
        }
        const json = (await response.json()) as IDharunPincodeResponse;
        if (!json?.data?.district || !json?.data?.state) {
            return null;
        }
        return json.data;
    }

    private async fetchFromIndiaPost(pincode: string): Promise<IIndiaPostOfficeRaw[] | null> {
        const response = await fetch(`https://api.postalpincode.in/pincode/${encodeURIComponent(pincode)}`, {
            signal: AbortSignal.timeout(5000),
        });
        if (!response.ok) {
            return null;
        }
        const json = (await response.json()) as IIndiaPostResponseItem[];
        const first = json?.[0];
        if (first?.Status !== "Success" || !Array.isArray(first.PostOffice) || first.PostOffice.length === 0) {
            return null;
        }
        return first.PostOffice;
    }

    async lookupByPincode(pincode: string): Promise<TPincodeLookupResponse> {
        const cleanPin = pincode.trim();

        try {
            const cached = await this.findOne({ pincode: cleanPin });
            if (cached) {
                const rawCachedVillages = cached.villages || [];
                const hasDirtySuffix = rawCachedVillages.some((village) => cleanVillageName(village.name) !== String(village.name || "").trim());
                const isMergedCache = cached.source.endsWith("-merged");

                if (isMergedCache && !hasDirtySuffix) {
                    return {
                        pincode: cached.pincode,
                        state: cached.state,
                        stateCode: cached.stateCode ?? null,
                        district: cached.district,
                        taluka: cached.taluka ?? null,
                        villages: rawCachedVillages,
                        source: cached.source,
                        fromCache: true,
                    };
                }
            }
        } catch (error) {
            logger.warn(`Pincode cache read skipped for ${cleanPin}`, error);
        }

        const [dharunResult, indiaPostResult] = await Promise.allSettled([this.fetchFromDharun(cleanPin), this.fetchFromIndiaPost(cleanPin)]);

        const dharunData = dharunResult.status === "fulfilled" ? dharunResult.value : null;
        const indiaPostOffices = indiaPostResult.status === "fulfilled" ? indiaPostResult.value : null;

        if (!dharunData && !indiaPostOffices) {
            throw new ApiError(HTTP_STATUS.NOT_FOUND, LOCATION_ERROR_MESSAGES.PINCODE_NOT_FOUND);
        }

        const firstIndiaPost = indiaPostOffices?.[0];
        const taluka = cleanTalukaValue(firstIndiaPost?.Block);
        const state = dharunData?.state || firstIndiaPost?.State || "";
        const district = dharunData?.district || firstIndiaPost?.District || "";
        const stateCode = dharunData?.stateCode ?? null;

        const villages = mergeAndCleanVillages(dharunData?.offices || [], indiaPostOffices || []);

        const baseSource = dharunData && indiaPostOffices ? "dharun+indiapost" : dharunData ? "dharun" : "indiapost";
        const source = `${baseSource}-merged`;

        try {
            await this.upsert(
                { pincode: cleanPin },
                {
                    $set: {
                        pincode: cleanPin,
                        state,
                        stateCode,
                        district,
                        taluka,
                        villages,
                        source,
                        fetchedAt: new Date(),
                    },
                },
            );
        } catch (error) {
            logger.warn(`Pincode cache write skipped for ${cleanPin}`, error);
        }

        return {
            pincode: cleanPin,
            state,
            stateCode,
            district,
            taluka,
            villages,
            source,
            fromCache: false,
        };
    }

    async searchOffices(query: string, state?: string, district?: string, limit = 20): Promise<TPincodeSearchItem[]> {
        const params = new URLSearchParams({
            q: query.trim(),
            limit: String(limit),
        });

        if (state) {
            params.set("state", state.trim());
        }
        if (district) {
            params.set("district", district.trim());
        }

        const response = await fetch(`https://api.dharun.dev/v1/pincode?${params.toString()}`, {
            signal: AbortSignal.timeout(5000),
        });

        if (!response.ok) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, LOCATION_ERROR_MESSAGES.LOOKUP_FAILED);
        }

        const json = (await response.json()) as IDharunSearchResponse;
        const list = Array.isArray(json?.data) ? json.data : [];

        return list.map((item) => ({
            pincode: item.pincode || "",
            name: cleanVillageName(item.name),
            district: item.district || "",
            state: item.state || "",
            stateCode: item.stateCode ?? null,
            latitude: item.latitude ?? null,
            longitude: item.longitude ?? null,
        }));
    }

    async resolveAddressFromPincode(pincode?: string | null, current: TAddressFields = {}): Promise<TAddressFields> {
        const trimmedPin = typeof pincode === "string" ? pincode.trim() : "";
        if (!trimmedPin) {
            return current;
        }

        const hasState = Boolean(current.state && current.state.trim().length > 0);
        const hasDistrict = Boolean(current.district && current.district.trim().length > 0);
        const hasTaluka = Boolean(current.taluka && current.taluka.trim().length > 0);

        if (hasState && hasDistrict && hasTaluka) {
            return current;
        }

        try {
            const lookup = await this.lookupByPincode(trimmedPin);
            return {
                ...current,
                state: hasState ? current.state : lookup.state || current.state,
                district: hasDistrict ? current.district : lookup.district || current.district,
                taluka: hasTaluka ? current.taluka : lookup.taluka || current.taluka,
            };
        } catch (error) {
            logger.warn(`Could not auto-resolve address for pincode ${trimmedPin}`, error);
            return current;
        }
    }
}
