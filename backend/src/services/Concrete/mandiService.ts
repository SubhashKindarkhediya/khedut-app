import { Op } from "sequelize";
import { delay, inject, injectable } from "tsyringe";
import { CROP_STATUS, HTTP_STATUS, MANDI_ATTRIBUTION, MANDI_DATA_SOURCE, MANDI_DEFAULT_STATE, MANDI_PRICE_UNIT, MANDI_SORT_BY, MANDI_SORT_ORDER, PAGINATION } from "../../constants/app";
import { MANDI_ERROR_MESSAGES } from "../../constants/errorMessages";
import { ApiError } from "../../helpers/apiError";
import { customPagination } from "../../helpers/utils";
import type { IMandiCommodityAttributes, IMandiPriceAttributes, IMandiYardAttributes, IUserMandiPreferenceAttributes } from "../../interfaces";
import { MandiCommodityModel } from "../../models/mongodb/mandiCommodityModel";
import { MandiPriceModel } from "../../models/mongodb/mandiPriceModel";
import { MandiYardModel } from "../../models/mongodb/mandiYardModel";
import { UserMandiPreferenceModel } from "../../models/mongodb/userMandiPreferenceModel";
import { Crop } from "../../models/psql/cropModel";
import { User } from "../../models/psql/userModel";
import type {
    TMandiCommoditiesQuery,
    TMandiCommoditySummary,
    TMandiCompareQuery,
    TMandiCompareResponse,
    TMandiDistrictItem,
    TMandiHistoryQuery,
    TMandiPriceHistoryResponse,
    TMandiPriceListItem,
    TMandiPricesByYardsQuery,
    TMandiTrendPoint,
    TMandiUpdatePreferencesPayload,
    TMandiYardPricesResponse,
    TMandiYardSummary,
    TMandiYardsQuery,
    TPaginatedResult,
} from "../../types";
import type { ICacheService } from "../Contracts/ICacheService";
import type { IMandiService } from "../Contracts/IMandiService";
import {
    buildConvertedPrices,
    compareMandiSortItems,
    convertQuintalValue,
    getCommoditySearchTerms,
    getCurrentIstDateStr,
    getDistrictDistanceTier,
    getYardSearchTerms,
    normalizeDistrictMeta,
    normalizeTextToken,
    shiftIsoDate,
    UNIT_METADATA,
} from "../Mandi/mandiMappings";
import { CacheService } from "./cacheService";

interface IUserMandiContext {
    normalizedDistrict: string | null;
    normalizedTaluka: string | null;
    myCropCodes: Set<string>;
    favoriteYardIds: Set<string>;
    favoriteCommodityIds: Set<string>;
    preferredUnit: MANDI_PRICE_UNIT;
}

const getDocId = (doc: { id?: string; _id?: unknown }): string => {
    return String(doc.id ?? doc._id);
};

const formatDisplayDateFromIso = (iso: string): string => {
    const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    if (!parts) {
        return iso;
    }
    return `${parts[3]}/${parts[2]}/${parts[1]}`;
};

@injectable()
export class MandiService implements IMandiService {
    constructor(
        @inject(delay(() => CacheService))
        private readonly cacheService: ICacheService,
    ) {}

    private async getUserContext(userId: string): Promise<IUserMandiContext> {
        const [user, crops, pref] = await Promise.all([
            User.findByPk(userId, { attributes: ["id", "district", "taluka", "state"] }),
            Crop.findAll({
                where: {
                    userId,
                    status: { [Op.in]: [CROP_STATUS.ACTIVE, CROP_STATUS.HARVESTED] },
                },
                attributes: ["cropCode"],
            }),
            UserMandiPreferenceModel.findOne({ userId }).lean(),
        ]);

        const normalizedDistrict = user?.district ? normalizeDistrictMeta(user.district).normalizedDistrict : null;
        const normalizedTaluka = user?.taluka ? normalizeTextToken(user.taluka) : null;
        const myCropCodes = new Set(crops.map((c) => String(c.cropCode)).filter(Boolean));

        return {
            normalizedDistrict,
            normalizedTaluka,
            myCropCodes,
            favoriteYardIds: new Set((pref?.favoriteYardIds || []).map(String)),
            favoriteCommodityIds: new Set((pref?.favoriteCommodityIds || []).map(String)),
            preferredUnit: pref?.preferredUnit || MANDI_PRICE_UNIT.MAN,
        };
    }

    private toYardSummary(
        yard: IMandiYardAttributes & { _id?: unknown },
        ctx: IUserMandiContext,
        meta?: { latestArrivalDate: string | null; commoditiesCount: number; isHighlightYard?: boolean },
    ): TMandiYardSummary {
        const id = getDocId(yard);
        const distInfo = getDistrictDistanceTier(ctx.normalizedDistrict, yard.normalizedDistrict);
        return {
            id,
            name: yard.name,
            nameGujarati: yard.nameGujarati ?? null,
            district: yard.district,
            districtGujarati: yard.districtGujarati ?? null,
            state: yard.state,
            marketCode: yard.marketCode ?? null,
            isMyDistrict: distInfo.tier === 0,
            isNearbyDistrict: distInfo.tier === 1,
            isHighlightYard: Boolean(meta?.isHighlightYard),
            isFavorite: ctx.favoriteYardIds.has(id),
            latestArrivalDate: meta?.latestArrivalDate ?? null,
            commoditiesCount: meta?.commoditiesCount ?? 0,
            searchTerms: getYardSearchTerms(yard.name, yard.nameGujarati, yard.district, yard.districtGujarati),
        };
    }

    private toCommoditySummary(commodity: IMandiCommodityAttributes & { _id?: unknown }, ctx: IUserMandiContext): TMandiCommoditySummary {
        const id = getDocId(commodity);
        return {
            id,
            name: commodity.name,
            nameGujarati: commodity.nameGujarati ?? null,
            category: commodity.category,
            categoryGujarati: commodity.categoryGujarati ?? null,
            cropCode: commodity.cropCode ?? null,
            isMyCrop: Boolean(commodity.cropCode && ctx.myCropCodes.has(String(commodity.cropCode))),
            isFavorite: ctx.favoriteCommodityIds.has(id),
            searchTerms: getCommoditySearchTerms(commodity.name, commodity.nameGujarati, commodity.aliases),
        };
    }

    private async buildPreviousPriceMap(records: Array<IMandiPriceAttributes & { _id?: unknown }>): Promise<Map<string, { arrivalDateStr: string; modalPricePerQuintal: number }>> {
        const prevMap = new Map<string, { arrivalDateStr: string; modalPricePerQuintal: number }>();
        if (records.length === 0) {
            return prevMap;
        }

        const yardIds = [...new Set(records.map((r) => r.yardId))];
        const commodityIds = [...new Set(records.map((r) => r.commodityId))];
        const maxDateStr =
            records
                .map((r) => r.arrivalDateStr)
                .sort()
                .pop() || "";
        const lookbackFloor = shiftIsoDate(maxDateStr, -15);

        const historicalRows = await MandiPriceModel.find({
            yardId: { $in: yardIds },
            commodityId: { $in: commodityIds },
            arrivalDateStr: { $gte: lookbackFloor, $lt: maxDateStr },
        })
            .sort({ arrivalDateStr: -1 })
            .lean();

        const exactBuckets = new Map<string, Array<{ arrivalDateStr: string; modalPricePerQuintal: number }>>();
        const fallbackBuckets = new Map<string, Array<{ arrivalDateStr: string; modalPricePerQuintal: number }>>();

        for (const row of historicalRows) {
            const exactKey = `${row.yardId}::${row.commodityId}::${row.normalizedVariety}::${row.normalizedGrade}`;
            const fallbackKey = `${row.yardId}::${row.commodityId}`;

            const exactList = exactBuckets.get(exactKey) ?? [];
            exactList.push({ arrivalDateStr: row.arrivalDateStr, modalPricePerQuintal: row.modalPricePerQuintal });
            exactBuckets.set(exactKey, exactList);

            const fbList = fallbackBuckets.get(fallbackKey) ?? [];
            fbList.push({ arrivalDateStr: row.arrivalDateStr, modalPricePerQuintal: row.modalPricePerQuintal });
            fallbackBuckets.set(fallbackKey, fbList);
        }

        for (const rec of records) {
            const exactKey = `${rec.yardId}::${rec.commodityId}::${rec.normalizedVariety}::${rec.normalizedGrade}`;
            const exactCandidates = exactBuckets.get(exactKey) ?? [];
            const match = exactCandidates.find((c) => c.arrivalDateStr < rec.arrivalDateStr);
            if (match) {
                prevMap.set(getDocId(rec), match);
                continue;
            }
            const fbCandidates = fallbackBuckets.get(`${rec.yardId}::${rec.commodityId}`) ?? [];
            const fbMatch = fbCandidates.find((c) => c.arrivalDateStr < rec.arrivalDateStr);
            if (fbMatch) {
                prevMap.set(getDocId(rec), fbMatch);
            }
        }

        return prevMap;
    }

    private formatPriceItem(
        rec: IMandiPriceAttributes & { _id?: unknown },
        yard: (IMandiYardAttributes & { _id?: unknown }) | undefined,
        commodity: (IMandiCommodityAttributes & { _id?: unknown }) | undefined,
        unit: MANDI_PRICE_UNIT,
        todayIstStr: string,
        prevComparable?: { arrivalDateStr: string; modalPricePerQuintal: number },
        ctx?: IUserMandiContext,
    ): TMandiPriceListItem {
        const prices = buildConvertedPrices(rec.minPricePerQuintal, rec.maxPricePerQuintal, rec.modalPricePerQuintal, unit);
        const isTodayPrice = rec.arrivalDateStr === todayIstStr;
        const priceStatusLabel = isTodayPrice ? "આજનો ભાવ" : "છેલ્લો ઉપલબ્ધ ભાવ";

        let priceChange: number | null = null;
        let priceChangePercent: number | null = null;
        let previousComparableDate: string | null = null;

        if (prevComparable && prevComparable.modalPricePerQuintal > 0) {
            previousComparableDate = prevComparable.arrivalDateStr;
            const prevConverted = convertQuintalValue(prevComparable.modalPricePerQuintal, unit);
            priceChange = Math.round((prices.modalPrice - prevConverted) * 100) / 100;
            priceChangePercent = Math.round(((rec.modalPricePerQuintal - prevComparable.modalPricePerQuintal) / prevComparable.modalPricePerQuintal) * 10000) / 100;
        }

        const isMyCrop = Boolean(ctx && commodity?.cropCode && ctx.myCropCodes.has(String(commodity.cropCode)));
        const searchTerms = commodity ? getCommoditySearchTerms(commodity.name, commodity.nameGujarati, commodity.aliases) : [];

        return {
            id: getDocId(rec),
            yardId: rec.yardId,
            yardName: yard?.name || "Unknown Yard",
            yardNameGujarati: yard?.nameGujarati ?? null,
            district: yard?.district || "Unknown",
            districtGujarati: yard?.districtGujarati ?? null,
            commodityId: rec.commodityId,
            commodityName: commodity?.name || "Unknown Commodity",
            commodityNameGujarati: commodity?.nameGujarati ?? null,
            category: commodity?.category || "OTHER",
            categoryGujarati: commodity?.categoryGujarati ?? null,
            isMyCrop,
            variety: rec.variety,
            grade: rec.grade,
            arrivalDate: rec.arrivalDateStr,
            isTodayPrice,
            priceStatusLabel,
            arrivalQuantity: rec.arrivalQuantity ?? null,
            prices,
            previousComparableDate,
            priceChange,
            priceChangePercent,
            fetchedAt: rec.fetchedAt instanceof Date ? rec.fetchedAt.toISOString() : String(rec.fetchedAt),
            source: rec.source || MANDI_DATA_SOURCE.DATA_GOV_AGMARKNET,
            attribution: MANDI_ATTRIBUTION,
            searchTerms,
        };
    }

    async getDistricts(userId: string): Promise<TMandiDistrictItem[]> {
        const ctx = await this.getUserContext(userId);
        const cacheKey = "mandi:districts:gujarat";
        let aggregated = await this.cacheService.get<Array<{ district: string; normalizedDistrict: string; districtGujarati: string | null; yardsCount: number }>>(cacheKey);

        if (!aggregated) {
            const rows = await MandiYardModel.aggregate<{
                _id: string;
                district: string;
                districtGujarati: string | null;
                yardsCount: number;
            }>([
                { $match: { isActive: true, state: MANDI_DEFAULT_STATE } },
                {
                    $group: {
                        _id: "$normalizedDistrict",
                        district: { $first: "$district" },
                        districtGujarati: { $first: "$districtGujarati" },
                        yardsCount: { $sum: 1 },
                    },
                },
                { $sort: { district: 1 } },
            ]);

            aggregated = rows.map((r) => ({
                district: r.district,
                normalizedDistrict: r._id,
                districtGujarati: r.districtGujarati ?? null,
                yardsCount: r.yardsCount,
            }));
            await this.cacheService.set(cacheKey, aggregated, 900);
        }

        return aggregated
            .map((d) => {
                const distInfo = getDistrictDistanceTier(ctx.normalizedDistrict, d.normalizedDistrict);
                return {
                    district: d.district,
                    districtGujarati: d.districtGujarati,
                    yardsCount: d.yardsCount,
                    isMyDistrict: distInfo.tier === 0,
                    isNearbyDistrict: distInfo.tier === 1,
                    distanceTier: distInfo.tier,
                    _order: distInfo.order,
                };
            })
            .sort((a, b) => a.distanceTier - b.distanceTier || a._order - b._order || a.district.localeCompare(b.district))
            .map(({ _order: _unusedOrder, ...item }) => item);
    }

    private async fetchYardLatestStats(yardIds: string[]): Promise<Array<[string, { latestArrivalDate: string; commoditiesCount: number }]>> {
        if (yardIds.length === 0) {
            return [];
        }
        const latestStats = await MandiPriceModel.aggregate<{ _id: string; latestArrivalDate: string; commoditiesCount: number }>([
            { $match: { yardId: { $in: yardIds } } },
            { $sort: { yardId: 1, arrivalDateStr: -1 } },
            {
                $group: {
                    _id: "$yardId",
                    latestArrivalDate: { $first: "$arrivalDateStr" },
                    commodityIds: { $addToSet: "$commodityId" },
                },
            },
            {
                $project: {
                    _id: 1,
                    latestArrivalDate: 1,
                    commoditiesCount: { $size: "$commodityIds" },
                },
            },
        ]);
        return latestStats.map((s) => [s._id, { latestArrivalDate: s.latestArrivalDate, commoditiesCount: s.commoditiesCount }]);
    }

    async getYards(query: TMandiYardsQuery, userId: string): Promise<TMandiYardSummary[]> {
        const ctx = await this.getUserContext(userId);
        let yards: Array<IMandiYardAttributes & { _id?: unknown }>;
        let statsEntries: Array<[string, { latestArrivalDate: string; commoditiesCount: number }]>;

        if (!query.search) {
            const cacheKey = "mandi:yards:base:gujarat";
            const cached = await this.cacheService.get<{
                yards: Array<IMandiYardAttributes & { _id?: unknown }>;
                statsEntries: Array<[string, { latestArrivalDate: string; commoditiesCount: number }]>;
            }>(cacheKey);

            if (cached) {
                yards = cached.yards;
                statsEntries = cached.statsEntries;
            } else {
                const baseYards = await MandiYardModel.find({ isActive: true, state: MANDI_DEFAULT_STATE }).sort({ name: 1 }).lean();
                yards = baseYards as Array<IMandiYardAttributes & { _id?: unknown }>;
                statsEntries = await this.fetchYardLatestStats(baseYards.map((y) => getDocId(y)));
                await this.cacheService.set(cacheKey, { yards, statsEntries }, 900);
            }

            if (query.district) {
                const targetDist = normalizeDistrictMeta(query.district).normalizedDistrict;
                yards = yards.filter((y) => y.normalizedDistrict === targetDist);
            }
        } else {
            const filter: Record<string, unknown> = { isActive: true, state: MANDI_DEFAULT_STATE };
            if (query.district) {
                filter.normalizedDistrict = normalizeDistrictMeta(query.district).normalizedDistrict;
            }
            const escaped = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            filter.$or = [
                { name: { $regex: escaped, $options: "i" } },
                { nameGujarati: { $regex: escaped, $options: "i" } },
                { district: { $regex: escaped, $options: "i" } },
                { districtGujarati: { $regex: escaped, $options: "i" } },
            ];

            yards = (await MandiYardModel.find(filter).sort({ name: 1 }).lean()) as Array<IMandiYardAttributes & { _id?: unknown }>;
            statsEntries = await this.fetchYardLatestStats(yards.map((y) => getDocId(y)));
        }

        const statsMap = new Map(statsEntries);

        let highlightYardId: string | null = null;
        if (ctx.normalizedDistrict) {
            const myDistrictYards = yards.filter((y) => y.normalizedDistrict === ctx.normalizedDistrict);
            const hqExact = myDistrictYards.find(
                (y) =>
                    y.normalizedName === `${ctx.normalizedDistrict} APMC` ||
                    y.normalizedName === ctx.normalizedDistrict ||
                    (ctx.normalizedTaluka && (y.normalizedName === `${ctx.normalizedTaluka} APMC` || y.normalizedName.startsWith(`${ctx.normalizedTaluka} `))),
            );
            const bestNonVeg = myDistrictYards
                .filter((y) => !/VEG|SUB\s*YARD/.test(y.normalizedName))
                .sort((a, b) => (statsMap.get(getDocId(b))?.commoditiesCount ?? 0) - (statsMap.get(getDocId(a))?.commoditiesCount ?? 0))[0];
            const chosen = hqExact || bestNonVeg || myDistrictYards[0];
            if (chosen) {
                highlightYardId = getDocId(chosen);
            }
        }

        let summaries = yards.map((y) => {
            const id = getDocId(y);
            const stat = statsMap.get(id);
            return this.toYardSummary(y as IMandiYardAttributes, ctx, {
                latestArrivalDate: stat?.latestArrivalDate ?? null,
                commoditiesCount: stat?.commoditiesCount ?? 0,
                isHighlightYard: Boolean(highlightYardId && id === highlightYardId),
            });
        });
        if (query.onlyFavorites) {
            summaries = summaries.filter((y) => y.isFavorite);
        }

        return summaries.sort((a, b) => {
            if (a.isFavorite !== b.isFavorite) {
                return Number(b.isFavorite) - Number(a.isFavorite);
            }
            if (a.isHighlightYard !== b.isHighlightYard) {
                return Number(b.isHighlightYard) - Number(a.isHighlightYard);
            }
            const tierA = getDistrictDistanceTier(ctx.normalizedDistrict, normalizeDistrictMeta(a.district).normalizedDistrict);
            const tierB = getDistrictDistanceTier(ctx.normalizedDistrict, normalizeDistrictMeta(b.district).normalizedDistrict);
            if (tierA.tier !== tierB.tier) {
                return tierA.tier - tierB.tier;
            }
            if (tierA.order !== tierB.order) {
                return tierA.order - tierB.order;
            }
            if (a.commoditiesCount !== b.commoditiesCount) {
                return b.commoditiesCount - a.commoditiesCount;
            }
            return a.name.localeCompare(b.name);
        });
    }

    async getYardById(yardId: string, userId: string): Promise<TMandiYardSummary> {
        const [yard, ctx] = await Promise.all([MandiYardModel.findById(yardId).lean(), this.getUserContext(userId)]);
        if (!yard) {
            throw new ApiError(HTTP_STATUS.NOT_FOUND, MANDI_ERROR_MESSAGES.YARD_NOT_FOUND);
        }

        const latestRow = await MandiPriceModel.findOne({ yardId: getDocId(yard) })
            .sort({ arrivalDateStr: -1 })
            .lean();
        const commoditiesCount = latestRow
            ? (
                  await MandiPriceModel.distinct("commodityId", {
                      yardId: getDocId(yard),
                      arrivalDateStr: latestRow.arrivalDateStr,
                  })
              ).length
            : 0;

        return this.toYardSummary(yard as IMandiYardAttributes, ctx, {
            latestArrivalDate: latestRow?.arrivalDateStr ?? null,
            commoditiesCount,
        });
    }

    async getCommodities(query: TMandiCommoditiesQuery, userId: string): Promise<TMandiCommoditySummary[]> {
        const ctx = await this.getUserContext(userId);
        let commodities: Array<IMandiCommodityAttributes & { _id?: unknown }>;

        if (!query.search) {
            const cacheKey = "mandi:commodities:base";
            const cached = await this.cacheService.get<Array<IMandiCommodityAttributes & { _id?: unknown }>>(cacheKey);
            if (cached) {
                commodities = cached;
            } else {
                commodities = (await MandiCommodityModel.find({ isActive: true }).sort({ name: 1 }).lean()) as Array<IMandiCommodityAttributes & { _id?: unknown }>;
                await this.cacheService.set(cacheKey, commodities, 900);
            }
            if (query.category) {
                const targetCategory = normalizeTextToken(query.category);
                commodities = commodities.filter((c) => c.category === targetCategory);
            }
        } else {
            const filter: Record<string, unknown> = { isActive: true };
            if (query.category) {
                filter.category = normalizeTextToken(query.category);
            }
            const escaped = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            filter.$or = [{ name: { $regex: escaped, $options: "i" } }, { nameGujarati: { $regex: escaped, $options: "i" } }, { aliases: { $regex: escaped, $options: "i" } }];
            commodities = (await MandiCommodityModel.find(filter).sort({ name: 1 }).lean()) as Array<IMandiCommodityAttributes & { _id?: unknown }>;
        }

        let summaries = commodities.map((c) => this.toCommoditySummary(c as IMandiCommodityAttributes, ctx));

        if (query.onlyFavorites) {
            summaries = summaries.filter((c) => c.isFavorite);
        }

        return summaries.sort((a, b) => {
            if (a.isFavorite !== b.isFavorite) {
                return Number(b.isFavorite) - Number(a.isFavorite);
            }
            if (a.isMyCrop !== b.isMyCrop) {
                return Number(b.isMyCrop) - Number(a.isMyCrop);
            }
            return a.name.localeCompare(b.name);
        });
    }

    async getCommodityCategories(): Promise<Array<{ category: string; categoryGujarati: string; count: number }>> {
        const cacheKey = "mandi:commodities:categories";
        const cached = await this.cacheService.get<Array<{ category: string; categoryGujarati: string; count: number }>>(cacheKey);
        if (cached) {
            return cached;
        }

        const rows = await MandiCommodityModel.aggregate<{ _id: string; categoryGujarati: string | null; count: number }>([
            { $match: { isActive: true } },
            {
                $group: {
                    _id: "$category",
                    categoryGujarati: { $first: "$categoryGujarati" },
                    count: { $sum: 1 },
                },
            },
            { $sort: { count: -1, _id: 1 } },
        ]);

        const mapped = rows.map((r) => ({
            category: r._id,
            categoryGujarati: r.categoryGujarati || r._id,
            count: r.count,
        }));
        await this.cacheService.set(cacheKey, mapped, 900);
        return mapped;
    }

    async getPricesByYards(
        query: TMandiPricesByYardsQuery,
        userId: string,
    ): Promise<
        TPaginatedResult<TMandiPriceListItem> & {
            unit: MANDI_PRICE_UNIT;
            unitLabelGujarati: string;
            latestArrivalDate: string | null;
            isShowingFallbackLatest: boolean;
            statusMessage: string | null;
            attribution: string;
        }
    > {
        const ctx = await this.getUserContext(userId);
        const unit = query.unit || ctx.preferredUnit || MANDI_PRICE_UNIT.MAN;
        const unitMeta = UNIT_METADATA[unit];
        const todayIstStr = getCurrentIstDateStr();

        const yardFilter: Record<string, unknown> = { isActive: true, state: MANDI_DEFAULT_STATE };
        if (query.district) {
            yardFilter.normalizedDistrict = normalizeDistrictMeta(query.district).normalizedDistrict;
        }

        const yards = await MandiYardModel.find(yardFilter).lean();
        const yardMap = new Map(yards.map((y) => [getDocId(y), y as IMandiYardAttributes]));

        const commodityFilter: Record<string, unknown> = { isActive: true };
        if (query.commodity) {
            const escaped = query.commodity.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            commodityFilter.$or = [{ id: query.commodity }, { name: { $regex: escaped, $options: "i" } }, { nameGujarati: { $regex: escaped, $options: "i" } }];
            if (/^[a-f\d]{24}$/i.test(query.commodity.trim())) {
                commodityFilter.$or = [{ _id: query.commodity.trim() }, ...(commodityFilter.$or as Array<Record<string, unknown>>)];
            }
        }
        const commodities = await MandiCommodityModel.find(commodityFilter).lean();
        const commodityMap = new Map(commodities.map((c) => [getDocId(c), c as IMandiCommodityAttributes]));

        let yardIds = Array.from(yardMap.keys());
        if (query.search) {
            const qLower = query.search.trim().toLowerCase();
            const matchingYardIds = yards
                .filter((y) => y.name.toLowerCase().includes(qLower) || (y.nameGujarati || "").toLowerCase().includes(qLower) || y.district.toLowerCase().includes(qLower))
                .map((y) => getDocId(y));
            const matchingCommodityIds = commodities.filter((c) => c.name.toLowerCase().includes(qLower) || (c.nameGujarati || "").toLowerCase().includes(qLower)).map((c) => getDocId(c));

            if (matchingYardIds.length > 0 && matchingCommodityIds.length === 0) {
                yardIds = matchingYardIds;
            }
        }

        const basePriceFilter: Record<string, unknown> = {
            yardId: { $in: yardIds },
            ...(query.commodity ? { commodityId: { $in: Array.from(commodityMap.keys()) } } : {}),
        };

        const latestRecord = await MandiPriceModel.findOne(basePriceFilter).sort({ arrivalDateStr: -1 }).lean();
        let targetDateStr = query.date || latestRecord?.arrivalDateStr || null;
        let isShowingFallbackLatest = false;

        if (query.date && targetDateStr) {
            const exactCount = await MandiPriceModel.countDocuments({ ...basePriceFilter, arrivalDateStr: query.date });
            if (exactCount === 0 && latestRecord?.arrivalDateStr) {
                targetDateStr = latestRecord.arrivalDateStr;
                isShowingFallbackLatest = true;
            }
        } else if (targetDateStr && targetDateStr !== todayIstStr) {
            isShowingFallbackLatest = true;
        }

        if (!targetDateStr || yardIds.length === 0) {
            const emptyPaginated = customPagination<TMandiPriceListItem>(0, query.page, query.limit, []);
            return {
                ...emptyPaginated,
                unit,
                unitLabelGujarati: unitMeta.labelGujarati,
                latestArrivalDate: null,
                isShowingFallbackLatest: false,
                statusMessage: null,
                attribution: MANDI_ATTRIBUTION,
            };
        }

        const finalFilter: Record<string, unknown> = {
            ...basePriceFilter,
            arrivalDateStr: targetDateStr,
        };

        if (query.search) {
            const qLower = query.search.trim().toLowerCase();
            const matchingYardIds = yards
                .filter((y) => y.name.toLowerCase().includes(qLower) || (y.nameGujarati || "").toLowerCase().includes(qLower) || y.district.toLowerCase().includes(qLower))
                .map((y) => getDocId(y));
            const matchingCommodityIds = commodities.filter((c) => c.name.toLowerCase().includes(qLower) || (c.nameGujarati || "").toLowerCase().includes(qLower)).map((c) => getDocId(c));

            finalFilter.$or = [{ yardId: { $in: matchingYardIds } }, { commodityId: { $in: matchingCommodityIds } }];
        }

        const page = Math.max(1, Number(query.page) || PAGINATION.DEFAULT_PAGE);
        const limit = Math.max(1, Math.min(PAGINATION.MAX_LIMIT, Number(query.limit) || 25));

        const allMatching = await MandiPriceModel.find(finalFilter).sort({ modalPricePerQuintal: -1 }).lean();
        allMatching.sort((a, b) => {
            const yardA = yardMap.get(a.yardId);
            const yardB = yardMap.get(b.yardId);
            const favA = ctx.favoriteYardIds.has(a.yardId) ? 1 : 0;
            const favB = ctx.favoriteYardIds.has(b.yardId) ? 1 : 0;
            if (favA !== favB) {
                return favB - favA;
            }
            const distA = ctx.normalizedDistrict && yardA?.normalizedDistrict === ctx.normalizedDistrict ? 1 : 0;
            const distB = ctx.normalizedDistrict && yardB?.normalizedDistrict === ctx.normalizedDistrict ? 1 : 0;
            if (distA !== distB) {
                return distB - distA;
            }
            return b.modalPricePerQuintal - a.modalPricePerQuintal;
        });

        const totalRecords = allMatching.length;
        const skip = (page - 1) * limit;
        const pagedRows = allMatching.slice(skip, skip + limit);
        const prevMap = await this.buildPreviousPriceMap(pagedRows as IMandiPriceAttributes[]);

        const formatted = pagedRows.map((row) =>
            this.formatPriceItem(row as IMandiPriceAttributes, yardMap.get(row.yardId), commodityMap.get(row.commodityId), unit, todayIstStr, prevMap.get(getDocId(row)), ctx),
        );

        const paginated = customPagination<TMandiPriceListItem>(totalRecords, page, limit, formatted);
        const statusMessage = isShowingFallbackLatest ? `હાલ ${formatDisplayDateFromIso(targetDateStr)} નો છેલ્લો ઉપલબ્ધ ભાવ દર્શાવેલ છે.` : null;

        return {
            ...paginated,
            unit,
            unitLabelGujarati: unitMeta.labelGujarati,
            latestArrivalDate: targetDateStr,
            isShowingFallbackLatest,
            statusMessage,
            attribution: MANDI_ATTRIBUTION,
        };
    }

    async getYardPrices(yardId: string, query: { date?: string; unit?: MANDI_PRICE_UNIT; search?: string }, userId: string): Promise<TMandiYardPricesResponse> {
        const [yardDoc, ctx] = await Promise.all([MandiYardModel.findById(yardId).lean(), this.getUserContext(userId)]);
        if (!yardDoc) {
            throw new ApiError(HTTP_STATUS.NOT_FOUND, MANDI_ERROR_MESSAGES.YARD_NOT_FOUND);
        }

        const unit = query.unit || ctx.preferredUnit || MANDI_PRICE_UNIT.MAN;
        const unitMeta = UNIT_METADATA[unit];
        const todayIstStr = getCurrentIstDateStr();
        const yardIdStr = getDocId(yardDoc);

        const latestRecord = await MandiPriceModel.findOne({ yardId: yardIdStr }).sort({ arrivalDateStr: -1 }).lean();
        let targetDateStr = query.date || latestRecord?.arrivalDateStr || null;
        let isShowingFallbackLatest = false;

        if (query.date) {
            const countOnRequested = await MandiPriceModel.countDocuments({ yardId: yardIdStr, arrivalDateStr: query.date });
            if (countOnRequested === 0 && latestRecord?.arrivalDateStr) {
                targetDateStr = latestRecord.arrivalDateStr;
                isShowingFallbackLatest = true;
            }
        } else if (targetDateStr && targetDateStr !== todayIstStr) {
            isShowingFallbackLatest = true;
        }

        if (!targetDateStr) {
            return {
                yard: this.toYardSummary(yardDoc as IMandiYardAttributes, ctx, { latestArrivalDate: null, commoditiesCount: 0 }),
                requestedDate: query.date ?? null,
                latestArrivalDate: null,
                isShowingFallbackLatest: false,
                statusMessage: null,
                unit,
                unitLabelGujarati: unitMeta.labelGujarati,
                attribution: MANDI_ATTRIBUTION,
                records: [],
            };
        }

        const rows = await MandiPriceModel.find({ yardId: yardIdStr, arrivalDateStr: targetDateStr }).sort({ modalPricePerQuintal: -1 }).lean();
        const commodityIds = [...new Set(rows.map((r) => r.commodityId))];
        const commodities = await MandiCommodityModel.find({ _id: { $in: commodityIds } }).lean();
        const commodityMap = new Map(commodities.map((c) => [getDocId(c), c as IMandiCommodityAttributes]));

        let filteredRows = rows;
        if (query.search) {
            const qLower = query.search.trim().toLowerCase();
            filteredRows = rows.filter((r) => {
                const c = commodityMap.get(r.commodityId);
                return (c?.name || "").toLowerCase().includes(qLower) || (c?.nameGujarati || "").toLowerCase().includes(qLower) || r.variety.toLowerCase().includes(qLower);
            });
        }

        const prevMap = await this.buildPreviousPriceMap(filteredRows as IMandiPriceAttributes[]);
        const formatted = filteredRows.map((row) =>
            this.formatPriceItem(row as IMandiPriceAttributes, yardDoc as IMandiYardAttributes, commodityMap.get(row.commodityId), unit, todayIstStr, prevMap.get(getDocId(row)), ctx),
        );

        const statusMessage = isShowingFallbackLatest ? `આજનો ભાવ ઉપલબ્ધ નથી — છેલ્લો ઉપલબ્ધ ભાવ (${formatDisplayDateFromIso(targetDateStr)}) દર્શાવેલ છે.` : null;

        return {
            yard: this.toYardSummary(yardDoc as IMandiYardAttributes, ctx, {
                latestArrivalDate: targetDateStr,
                commoditiesCount: commodityIds.length,
            }),
            requestedDate: query.date ?? null,
            latestArrivalDate: targetDateStr,
            isShowingFallbackLatest,
            statusMessage,
            unit,
            unitLabelGujarati: unitMeta.labelGujarati,
            attribution: MANDI_ATTRIBUTION,
            records: formatted,
        };
    }

    async compareCommodityPrices(
        commodityId: string,
        query: TMandiCompareQuery,
        userId: string,
    ): Promise<TMandiCompareResponse & { pagination: { totalRecords: number; totalPages: number; currentPage: number; limit: number } }> {
        const [commodityDoc, ctx] = await Promise.all([MandiCommodityModel.findById(commodityId).lean(), this.getUserContext(userId)]);
        if (!commodityDoc) {
            throw new ApiError(HTTP_STATUS.NOT_FOUND, MANDI_ERROR_MESSAGES.COMMODITY_NOT_FOUND);
        }

        const unit = query.unit || ctx.preferredUnit || MANDI_PRICE_UNIT.MAN;
        const unitMeta = UNIT_METADATA[unit];
        const todayIstStr = getCurrentIstDateStr();
        const commIdStr = getDocId(commodityDoc);

        const latestRecord = await MandiPriceModel.findOne({ commodityId: commIdStr }).sort({ arrivalDateStr: -1 }).lean();
        let targetDateStr = query.date || latestRecord?.arrivalDateStr || null;
        let isShowingFallbackLatest = false;

        if (query.date) {
            const countOnRequested = await MandiPriceModel.countDocuments({ commodityId: commIdStr, arrivalDateStr: query.date });
            if (countOnRequested === 0 && latestRecord?.arrivalDateStr) {
                targetDateStr = latestRecord.arrivalDateStr;
                isShowingFallbackLatest = true;
            }
        } else if (targetDateStr && targetDateStr !== todayIstStr) {
            isShowingFallbackLatest = true;
        }

        const sortBy = query.sortBy || MANDI_SORT_BY.MODAL_PRICE;
        const sortOrder = query.sortOrder || MANDI_SORT_ORDER.DESC;
        const page = Math.max(1, Number(query.page) || PAGINATION.DEFAULT_PAGE);
        const limit = Math.max(1, Math.min(PAGINATION.MAX_LIMIT, Number(query.limit) || 30));

        if (!targetDateStr) {
            return {
                commodity: this.toCommoditySummary(commodityDoc as IMandiCommodityAttributes, ctx),
                unit,
                unitLabelGujarati: unitMeta.labelGujarati,
                latestArrivalDate: null,
                isShowingFallbackLatest: false,
                statusMessage: null,
                availableVarieties: [],
                availableGrades: [],
                attribution: MANDI_ATTRIBUTION,
                records: [],
                pagination: { totalRecords: 0, totalPages: 0, currentPage: 1, limit },
            };
        }

        const priceFilter: Record<string, unknown> = { commodityId: commIdStr, arrivalDateStr: targetDateStr };
        const allForDate = await MandiPriceModel.find(priceFilter).lean();
        const availableVarieties = [...new Set(allForDate.map((r) => r.variety).filter(Boolean))].sort();
        const availableGrades = [...new Set(allForDate.map((r) => r.grade).filter(Boolean))].sort();

        const yardIds = [...new Set(allForDate.map((r) => r.yardId))];
        const yardFilter: Record<string, unknown> = { _id: { $in: yardIds } };
        if (query.district) {
            yardFilter.normalizedDistrict = normalizeDistrictMeta(query.district).normalizedDistrict;
        }
        const yards = await MandiYardModel.find(yardFilter).lean();
        const yardMap = new Map(yards.map((y) => [getDocId(y), y as IMandiYardAttributes]));

        let filtered = allForDate.filter((r) => yardMap.has(r.yardId));
        if (query.variety) {
            const normVar = normalizeTextToken(query.variety);
            filtered = filtered.filter((r) => r.normalizedVariety === normVar);
        }
        if (query.grade) {
            const normGrade = normalizeTextToken(query.grade);
            filtered = filtered.filter((r) => r.normalizedGrade === normGrade);
        }

        const sortable = filtered.map((r) => ({
            row: r,
            modalPricePerQuintal: r.modalPricePerQuintal,
            minPricePerQuintal: r.minPricePerQuintal,
            maxPricePerQuintal: r.maxPricePerQuintal,
            yardName: yardMap.get(r.yardId)?.name || "",
        }));
        sortable.sort((a, b) => compareMandiSortItems(a, b, sortBy, sortOrder));

        const totalRecords = sortable.length;
        const totalPages = totalRecords === 0 ? 0 : Math.ceil(totalRecords / limit);
        const currentPage = totalPages === 0 ? 1 : Math.min(page, totalPages);
        const pagedRows = sortable.slice((currentPage - 1) * limit, currentPage * limit).map((s) => s.row);

        const prevMap = await this.buildPreviousPriceMap(pagedRows as IMandiPriceAttributes[]);
        const formatted = pagedRows.map((row) =>
            this.formatPriceItem(row as IMandiPriceAttributes, yardMap.get(row.yardId), commodityDoc as IMandiCommodityAttributes, unit, todayIstStr, prevMap.get(getDocId(row)), ctx),
        );

        const statusMessage = isShowingFallbackLatest ? `આજનો ભાવ ઉપલબ્ધ નથી — છેલ્લો ઉપલબ્ધ ભાવ (${formatDisplayDateFromIso(targetDateStr)}) દર્શાવેલ છે.` : null;

        return {
            commodity: this.toCommoditySummary(commodityDoc as IMandiCommodityAttributes, ctx),
            unit,
            unitLabelGujarati: unitMeta.labelGujarati,
            latestArrivalDate: targetDateStr,
            isShowingFallbackLatest,
            statusMessage,
            availableVarieties,
            availableGrades,
            attribution: MANDI_ATTRIBUTION,
            records: formatted,
            pagination: { totalRecords, totalPages, currentPage, limit },
        };
    }

    async getPriceHistory(query: TMandiHistoryQuery, userId: string): Promise<TMandiPriceHistoryResponse> {
        const [yardDoc, commodityDoc, ctx] = await Promise.all([MandiYardModel.findById(query.yardId).lean(), MandiCommodityModel.findById(query.commodityId).lean(), this.getUserContext(userId)]);

        if (!yardDoc) {
            throw new ApiError(HTTP_STATUS.NOT_FOUND, MANDI_ERROR_MESSAGES.YARD_NOT_FOUND);
        }
        if (!commodityDoc) {
            throw new ApiError(HTTP_STATUS.NOT_FOUND, MANDI_ERROR_MESSAGES.COMMODITY_NOT_FOUND);
        }

        const todayIstStr = getCurrentIstDateStr();
        const toDate = query.toDate || todayIstStr;
        const fromDate = query.fromDate || shiftIsoDate(toDate, -30);

        if (fromDate > toDate) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, MANDI_ERROR_MESSAGES.INVALID_DATE_RANGE);
        }

        const unit = query.unit || ctx.preferredUnit || MANDI_PRICE_UNIT.MAN;
        const unitMeta = UNIT_METADATA[unit];

        const filter: Record<string, unknown> = {
            yardId: getDocId(yardDoc),
            commodityId: getDocId(commodityDoc),
            arrivalDateStr: { $gte: fromDate, $lte: toDate },
        };

        let targetVariety = query.variety ? normalizeTextToken(query.variety) : null;
        let targetGrade = query.grade ? normalizeTextToken(query.grade) : null;

        if (!targetVariety) {
            const latestRow = await MandiPriceModel.findOne({ yardId: getDocId(yardDoc), commodityId: getDocId(commodityDoc) })
                .sort({ arrivalDateStr: -1 })
                .lean();
            if (latestRow) {
                targetVariety = latestRow.normalizedVariety;
                targetGrade = targetGrade || latestRow.normalizedGrade;
            }
        }

        if (targetVariety) {
            filter.normalizedVariety = targetVariety;
        }
        if (targetGrade) {
            filter.normalizedGrade = targetGrade;
        }

        const rawRows = await MandiPriceModel.find(filter).sort({ arrivalDateStr: 1 }).lean();

        // Deduplicate by arrivalDateStr in case variety/grade wasn't narrowed
        const byDateMap = new Map<string, (typeof rawRows)[number]>();
        for (const r of rawRows) {
            byDateMap.set(r.arrivalDateStr, r);
        }
        const seriesRows = Array.from(byDateMap.values()).sort((a, b) => a.arrivalDateStr.localeCompare(b.arrivalDateStr));

        const toPoint = (r: (typeof seriesRows)[number]): TMandiTrendPoint => ({
            arrivalDate: r.arrivalDateStr,
            minPrice: convertQuintalValue(r.minPricePerQuintal, unit),
            maxPrice: convertQuintalValue(r.maxPricePerQuintal, unit),
            modalPrice: convertQuintalValue(r.modalPricePerQuintal, unit),
            minPricePerQuintal: r.minPricePerQuintal,
            maxPricePerQuintal: r.maxPricePerQuintal,
            modalPricePerQuintal: r.modalPricePerQuintal,
            variety: r.variety,
            grade: r.grade,
        });

        const thirtyDaySeries = seriesRows.map(toPoint);
        const sevenDayFloor = shiftIsoDate(toDate, -6);
        const sevenDaySeries = thirtyDaySeries.filter((p) => p.arrivalDate >= sevenDayFloor);

        const latest = thirtyDaySeries.length > 0 ? thirtyDaySeries[thirtyDaySeries.length - 1] : null;
        const previous = thirtyDaySeries.length >= 2 ? thirtyDaySeries[thirtyDaySeries.length - 2] : null;
        const hasEnoughData = thirtyDaySeries.length >= 2;

        let changeAmount: number | null = null;
        let changePercent: number | null = null;
        if (latest && previous && previous.modalPricePerQuintal > 0) {
            changeAmount = Math.round((latest.modalPrice - previous.modalPrice) * 100) / 100;
            changePercent = Math.round(((latest.modalPricePerQuintal - previous.modalPricePerQuintal) / previous.modalPricePerQuintal) * 10000) / 100;
        }

        const avgOf = (pts: TMandiTrendPoint[]): number | null => {
            if (pts.length === 0) {
                return null;
            }
            const sum = pts.reduce((acc, p) => acc + p.modalPrice, 0);
            return Math.round((sum / pts.length) * 100) / 100;
        };

        return {
            yard: this.toYardSummary(yardDoc as IMandiYardAttributes, ctx),
            commodity: this.toCommoditySummary(commodityDoc as IMandiCommodityAttributes, ctx),
            variety: latest?.variety ?? query.variety ?? null,
            grade: latest?.grade ?? query.grade ?? null,
            unit,
            unitLabelGujarati: unitMeta.labelGujarati,
            hasEnoughData,
            insufficientDataMessage: hasEnoughData ? null : "પૂરતો ડેટા ઉપલબ્ધ નથી",
            latest,
            previous,
            changeAmount,
            changePercent,
            sevenDayAvgModal: avgOf(sevenDaySeries),
            thirtyDayAvgModal: avgOf(thirtyDaySeries),
            sevenDaySeries,
            thirtyDaySeries,
            attribution: MANDI_ATTRIBUTION,
        };
    }

    async getMyCropPrices(
        userId: string,
        requestedUnit?: MANDI_PRICE_UNIT,
    ): Promise<{ crops: TMandiCommoditySummary[]; unit: MANDI_PRICE_UNIT; unitLabelGujarati: string; records: TMandiPriceListItem[]; attribution: string }> {
        const ctx = await this.getUserContext(userId);
        const unit = requestedUnit || ctx.preferredUnit || MANDI_PRICE_UNIT.MAN;
        const unitMeta = UNIT_METADATA[unit];
        const todayIstStr = getCurrentIstDateStr();

        if (ctx.myCropCodes.size === 0) {
            return {
                crops: [],
                unit,
                unitLabelGujarati: unitMeta.labelGujarati,
                records: [],
                attribution: MANDI_ATTRIBUTION,
            };
        }

        const matchedCommodities = await MandiCommodityModel.find({
            isActive: true,
            cropCode: { $in: Array.from(ctx.myCropCodes) },
        }).lean();

        const crops = matchedCommodities.map((c) => this.toCommoditySummary(c as IMandiCommodityAttributes, ctx));
        const commodityMap = new Map(matchedCommodities.map((c) => [getDocId(c), c as IMandiCommodityAttributes]));
        const commIds = Array.from(commodityMap.keys());

        if (commIds.length === 0) {
            return { crops: [], unit, unitLabelGujarati: unitMeta.labelGujarati, records: [], attribution: MANDI_ATTRIBUTION };
        }

        const latestRecord = await MandiPriceModel.findOne({ commodityId: { $in: commIds } })
            .sort({ arrivalDateStr: -1 })
            .lean();
        if (!latestRecord) {
            return { crops, unit, unitLabelGujarati: unitMeta.labelGujarati, records: [], attribution: MANDI_ATTRIBUTION };
        }

        const rows = await MandiPriceModel.find({
            commodityId: { $in: commIds },
            arrivalDateStr: latestRecord.arrivalDateStr,
        })
            .sort({ modalPricePerQuintal: -1 })
            .limit(40)
            .lean();

        const yardIds = [...new Set(rows.map((r) => r.yardId))];
        const yards = await MandiYardModel.find({ _id: { $in: yardIds } }).lean();
        const yardMap = new Map(yards.map((y) => [getDocId(y), y as IMandiYardAttributes]));
        const prevMap = await this.buildPreviousPriceMap(rows as IMandiPriceAttributes[]);

        rows.sort((a, b) => {
            const distA = ctx.normalizedDistrict && yardMap.get(a.yardId)?.normalizedDistrict === ctx.normalizedDistrict ? 1 : 0;
            const distB = ctx.normalizedDistrict && yardMap.get(b.yardId)?.normalizedDistrict === ctx.normalizedDistrict ? 1 : 0;
            if (distA !== distB) {
                return distB - distA;
            }
            return b.modalPricePerQuintal - a.modalPricePerQuintal;
        });

        const records = rows.map((row) =>
            this.formatPriceItem(row as IMandiPriceAttributes, yardMap.get(row.yardId), commodityMap.get(row.commodityId), unit, todayIstStr, prevMap.get(getDocId(row)), ctx),
        );

        return {
            crops,
            unit,
            unitLabelGujarati: unitMeta.labelGujarati,
            records,
            attribution: MANDI_ATTRIBUTION,
        };
    }

    async getPreferences(userId: string): Promise<IUserMandiPreferenceAttributes> {
        const existing = await UserMandiPreferenceModel.findOne({ userId }).lean();
        if (existing) {
            return existing as IUserMandiPreferenceAttributes;
        }
        const created = await UserMandiPreferenceModel.create({
            userId,
            favoriteYardIds: [],
            favoriteCommodityIds: [],
            preferredUnit: MANDI_PRICE_UNIT.MAN,
        });
        return created.toJSON() as IUserMandiPreferenceAttributes;
    }

    async updatePreferences(userId: string, payload: TMandiUpdatePreferencesPayload): Promise<IUserMandiPreferenceAttributes> {
        const updates: Record<string, unknown> = {};
        if (payload.preferredUnit !== undefined) {
            updates.preferredUnit = payload.preferredUnit;
        }
        if (payload.favoriteYardIds !== undefined) {
            updates.favoriteYardIds = [...new Set(payload.favoriteYardIds)];
        }
        if (payload.favoriteCommodityIds !== undefined) {
            updates.favoriteCommodityIds = [...new Set(payload.favoriteCommodityIds)];
        }

        const updated = await UserMandiPreferenceModel.findOneAndUpdate(
            { userId },
            {
                $set: updates,
                $setOnInsert: { userId },
            },
            { upsert: true, new: true },
        ).lean();

        return updated as IUserMandiPreferenceAttributes;
    }

    async toggleFavoriteYard(userId: string, yardId: string): Promise<IUserMandiPreferenceAttributes> {
        const yard = await MandiYardModel.findById(yardId).lean();
        if (!yard) {
            throw new ApiError(HTTP_STATUS.NOT_FOUND, MANDI_ERROR_MESSAGES.YARD_NOT_FOUND);
        }

        const pref = await this.getPreferences(userId);
        const yardIdStr = getDocId(yard);
        const currentSet = new Set(pref.favoriteYardIds || []);
        if (currentSet.has(yardIdStr)) {
            currentSet.delete(yardIdStr);
        } else {
            currentSet.add(yardIdStr);
        }

        return this.updatePreferences(userId, { favoriteYardIds: Array.from(currentSet) });
    }

    async toggleFavoriteCommodity(userId: string, commodityId: string): Promise<IUserMandiPreferenceAttributes> {
        const commodity = await MandiCommodityModel.findById(commodityId).lean();
        if (!commodity) {
            throw new ApiError(HTTP_STATUS.NOT_FOUND, MANDI_ERROR_MESSAGES.COMMODITY_NOT_FOUND);
        }

        const pref = await this.getPreferences(userId);
        const commIdStr = getDocId(commodity);
        const currentSet = new Set(pref.favoriteCommodityIds || []);
        if (currentSet.has(commIdStr)) {
            currentSet.delete(commIdStr);
        } else {
            currentSet.add(commIdStr);
        }

        return this.updatePreferences(userId, { favoriteCommodityIds: Array.from(currentSet) });
    }
}
