import type { FilterQuery, Model } from "mongoose";
import { delay, inject, singleton } from "tsyringe";
import { ENV_VARIABLE } from "../../configs/env";
import { logger } from "../../configs/logger";
import { HTTP_STATUS, MANDI_DATA_SOURCE, MANDI_DEFAULT_STATE, MANDI_SYNC_STATUS, MANDI_SYNC_TRIGGER, PAGINATION } from "../../constants/app";
import { MANDI_ERROR_MESSAGES } from "../../constants/errorMessages";
import { ApiError } from "../../helpers/apiError";
import type { IMandiSyncLogAttributes } from "../../interfaces";
import { MandiCommodityModel } from "../../models/mongodb/mandiCommodityModel";
import { MandiPriceModel } from "../../models/mongodb/mandiPriceModel";
import { MandiSyncLogModel } from "../../models/mongodb/mandiSyncLogModel";
import { MandiYardModel } from "../../models/mongodb/mandiYardModel";
import type { TFilterReqData, TMandiSyncResult, TMandiSyncTriggerPayload, TPaginatedResult, TRawAgmarknetRecord } from "../../types";
import type { ICacheService } from "../Contracts/ICacheService";
import type { IMandiSyncService } from "../Contracts/IMandiSyncService";
import type { IMongooseFindOptions } from "../Contracts/IMongooseCommonService";
import { DataGovAgmarknetProvider, type IMandiDataProvider } from "../Mandi/DataGovAgmarknetProvider";
import {
    CATEGORY_GUJARATI_MAP,
    getCurrentIstDateStr,
    INITIAL_COMMODITY_SPECS,
    inferYardGujaratiName,
    matchCommoditySpec,
    normalizeDistrictMeta,
    normalizeTextToken,
    shiftIsoDate,
} from "../Mandi/mandiMappings";
import { CacheService } from "./cacheService";
import { MongooseCommonService } from "./mongooseCommonService";

@singleton()
export class MandiSyncService extends MongooseCommonService<IMandiSyncLogAttributes> implements IMandiSyncService {
    private syncInProgress = false;
    private provider: IMandiDataProvider;

    constructor(
        @inject(delay(() => CacheService))
        private readonly cacheService: ICacheService,
    ) {
        super(MandiSyncLogModel as unknown as Model<IMandiSyncLogAttributes>);
        this.provider = new DataGovAgmarknetProvider();
    }

    setProvider(provider: IMandiDataProvider): void {
        this.provider = provider;
    }

    isSyncInProgress(): boolean {
        return this.syncInProgress;
    }

    getFilter(reqData: TFilterReqData<IMandiSyncLogAttributes>): {
        filter: FilterQuery<IMandiSyncLogAttributes>;
        options: IMongooseFindOptions<IMandiSyncLogAttributes>;
    } {
        const filter: FilterQuery<IMandiSyncLogAttributes> = {};
        if (reqData.status !== undefined) {
            filter.status = reqData.status;
        }
        return {
            filter,
            options: {
                page: Number(reqData.page) || PAGINATION.DEFAULT_PAGE,
                limit: Number(reqData.limit) || 20,
                sort: { startedAt: -1 },
                lean: true,
            },
        };
    }

    async ensureSeedCommodities(): Promise<void> {
        const ops = INITIAL_COMMODITY_SPECS.map((spec) => ({
            updateOne: {
                filter: { normalizedName: spec.name.toUpperCase() },
                update: {
                    $setOnInsert: {
                        name: spec.name,
                        normalizedName: spec.name.toUpperCase(),
                        sourceCommodityName: spec.name,
                        isActive: true,
                    },
                    $set: {
                        nameGujarati: spec.nameGujarati,
                        category: spec.category,
                        categoryGujarati: spec.categoryGujarati,
                        cropCode: spec.cropCode,
                    },
                    $addToSet: {
                        aliases: { $each: spec.aliases },
                    },
                },
                upsert: true,
            },
        }));

        if (ops.length > 0) {
            await MandiCommodityModel.bulkWrite(ops, { ordered: false });
        }
    }

    private async resolveOrCreateYards(records: TRawAgmarknetRecord[]): Promise<Map<string, string>> {
        const yardMap = new Map<string, string>();
        const uniqueYards = new Map<
            string,
            { name: string; normalizedName: string; district: string; normalizedDistrict: string; districtGujarati: string | null; state: string; nameGujarati: string | null }
        >();

        for (const rec of records) {
            const normName = normalizeTextToken(rec.market);
            const key = `${rec.state}::${normName}`;
            if (uniqueYards.has(key)) {
                continue;
            }
            const distMeta = normalizeDistrictMeta(rec.district);
            uniqueYards.set(key, {
                name: rec.market.trim(),
                normalizedName: normName,
                district: distMeta.district,
                normalizedDistrict: distMeta.normalizedDistrict,
                districtGujarati: distMeta.districtGujarati,
                state: rec.state.trim() || MANDI_DEFAULT_STATE,
                nameGujarati: inferYardGujaratiName(rec.market, distMeta.districtGujarati),
            });
        }

        if (uniqueYards.size === 0) {
            return yardMap;
        }

        const upsertOps: Array<Record<string, unknown>> = [];
        for (const y of uniqueYards.values()) {
            upsertOps.push({
                updateOne: {
                    filter: { state: y.state, normalizedName: y.normalizedName },
                    update: {
                        $set: {
                            nameGujarati: y.nameGujarati,
                            district: y.district,
                            normalizedDistrict: y.normalizedDistrict,
                            districtGujarati: y.districtGujarati,
                            isActive: true,
                        },
                        $setOnInsert: {
                            name: y.name,
                            normalizedName: y.normalizedName,
                            state: y.state,
                            stateCode: "GJ",
                            marketCode: null,
                            source: MANDI_DATA_SOURCE.DATA_GOV_AGMARKNET,
                        },
                    },
                    upsert: true,
                },
            });
        }

        if (upsertOps.length > 0) {
            await MandiYardModel.bulkWrite(upsertOps as Parameters<typeof MandiYardModel.bulkWrite>[0], { ordered: false });
            const reloaded = await MandiYardModel.find({
                state: { $in: [...new Set(Array.from(uniqueYards.values()).map((y) => y.state))] },
                normalizedName: { $in: Array.from(uniqueYards.values()).map((y) => y.normalizedName) },
            }).lean();
            for (const doc of reloaded) {
                const idStr = String(doc.id ?? (doc as Record<string, unknown>)._id);
                yardMap.set(`${doc.state}::${doc.normalizedName}`, idStr);
            }
        }

        return yardMap;
    }

    private async resolveOrCreateCommodities(records: TRawAgmarknetRecord[]): Promise<Map<string, string>> {
        await this.ensureSeedCommodities();

        const commodityMap = new Map<string, string>();
        const allCommodities = await MandiCommodityModel.find({}).lean();

        const findInDb = (rawName: string): string | null => {
            const norm = normalizeTextToken(rawName);
            const matchedSpec = matchCommoditySpec(rawName);

            for (const doc of allCommodities) {
                if (doc.normalizedName === norm || (doc.aliases || []).some((a) => normalizeTextToken(a) === norm)) {
                    return String(doc.id ?? (doc as Record<string, unknown>)._id);
                }
                if (matchedSpec && doc.normalizedName === matchedSpec.name.toUpperCase()) {
                    return String(doc.id ?? (doc as Record<string, unknown>)._id);
                }
            }
            return null;
        };

        const missingSpecs = new Map<string, { rawName: string; norm: string }>();
        for (const rec of records) {
            const norm = normalizeTextToken(rec.commodity);
            if (commodityMap.has(norm)) {
                continue;
            }
            const existingId = findInDb(rec.commodity);
            if (existingId) {
                commodityMap.set(norm, existingId);
            } else if (!missingSpecs.has(norm)) {
                missingSpecs.set(norm, { rawName: rec.commodity.trim(), norm });
            }
        }

        if (missingSpecs.size > 0) {
            const ops = Array.from(missingSpecs.values()).map((item) => ({
                updateOne: {
                    filter: { normalizedName: item.norm },
                    update: {
                        $setOnInsert: {
                            name: item.rawName,
                            normalizedName: item.norm,
                            nameGujarati: null,
                            category: "OTHER",
                            categoryGujarati: CATEGORY_GUJARATI_MAP.OTHER,
                            cropCode: null,
                            aliases: [item.norm],
                            sourceCommodityName: item.rawName,
                            isActive: true,
                        },
                    },
                    upsert: true,
                },
            }));

            await MandiCommodityModel.bulkWrite(ops, { ordered: false });
            const reloaded = await MandiCommodityModel.find({
                normalizedName: { $in: Array.from(missingSpecs.keys()) },
            }).lean();
            for (const doc of reloaded) {
                commodityMap.set(doc.normalizedName, String(doc.id ?? (doc as Record<string, unknown>)._id));
            }
        }

        return commodityMap;
    }

    async syncGujaratPrices(triggerType: MANDI_SYNC_TRIGGER = MANDI_SYNC_TRIGGER.CRON, triggeredByUserId: string | null = null, payload: TMandiSyncTriggerPayload = {}): Promise<TMandiSyncResult> {
        if (this.syncInProgress) {
            throw new ApiError(HTTP_STATUS.CONFLICT, MANDI_ERROR_MESSAGES.SYNC_ALREADY_RUNNING);
        }

        this.syncInProgress = true;
        const startedAt = new Date();
        const targetResourceId = payload.resourceId || (payload.arrivalDate ? ENV_VARIABLE.DATA_GOV_IN_VARIETY_RESOURCE_ID : ENV_VARIABLE.DATA_GOV_IN_DAILY_RESOURCE_ID);

        const syncLog = await MandiSyncLogModel.create({
            resourceId: targetResourceId,
            triggerType,
            triggeredByUserId,
            startedAt,
            status: MANDI_SYNC_STATUS.RUNNING,
            totalFetched: 0,
            totalInserted: 0,
            totalUpdated: 0,
            totalSkipped: 0,
            errorMessage: null,
        });
        const syncLogId = String(syncLog.id ?? syncLog._id);

        try {
            const fetchResult = await this.provider.fetchGujaratPrices({
                resourceId: targetResourceId,
                state: MANDI_DEFAULT_STATE,
                arrivalDateIso: payload.arrivalDate,
            });

            const fetchedAt = new Date();
            const yardMap = await this.resolveOrCreateYards(fetchResult.records);
            const commodityMap = await this.resolveOrCreateCommodities(fetchResult.records);

            const priceOps: Array<Record<string, unknown>> = [];
            let extraSkipped = 0;

            for (const rec of fetchResult.records) {
                const yardId = yardMap.get(`${rec.state}::${normalizeTextToken(rec.market)}`);
                const commodityId = commodityMap.get(normalizeTextToken(rec.commodity));
                if (!yardId || !commodityId) {
                    extraSkipped += 1;
                    continue;
                }

                const normalizedVariety = normalizeTextToken(rec.variety) || "OTHER";
                const normalizedGrade = normalizeTextToken(rec.grade) || "FAQ";

                priceOps.push({
                    updateOne: {
                        filter: {
                            yardId,
                            commodityId,
                            normalizedVariety,
                            normalizedGrade,
                            arrivalDateStr: rec.arrivalDateStr,
                        },
                        update: {
                            $set: {
                                variety: rec.variety,
                                grade: rec.grade,
                                arrivalDate: rec.arrivalDate,
                                minPricePerQuintal: rec.minPricePerQuintal,
                                maxPricePerQuintal: rec.maxPricePerQuintal,
                                modalPricePerQuintal: rec.modalPricePerQuintal,
                                arrivalQuantity: rec.arrivalQuantity,
                                source: MANDI_DATA_SOURCE.DATA_GOV_AGMARKNET,
                                sourceResourceId: rec.sourceResourceId,
                                sourceRecordId: rec.sourceRecordId,
                                fetchedAt,
                            },
                            $setOnInsert: {
                                yardId,
                                commodityId,
                                normalizedVariety,
                                normalizedGrade,
                                arrivalDateStr: rec.arrivalDateStr,
                            },
                        },
                        upsert: true,
                    },
                });
            }

            let totalInserted = 0;
            let totalUpdated = 0;

            if (priceOps.length > 0) {
                const bulkRes = await MandiPriceModel.bulkWrite(priceOps as Parameters<typeof MandiPriceModel.bulkWrite>[0], { ordered: false });
                totalInserted = bulkRes.upsertedCount ?? 0;
                totalUpdated = bulkRes.modifiedCount ?? 0;
            }

            const totalSkipped = fetchResult.skippedCount + extraSkipped;
            const totalFetched = fetchResult.records.length + fetchResult.skippedCount;
            const status = totalSkipped > 0 && fetchResult.records.length > 0 ? MANDI_SYNC_STATUS.PARTIAL : MANDI_SYNC_STATUS.SUCCESS;
            const completedAt = new Date();

            await MandiSyncLogModel.updateOne(
                { _id: syncLogId },
                {
                    $set: {
                        status,
                        completedAt,
                        totalFetched,
                        totalInserted,
                        totalUpdated,
                        totalSkipped,
                    },
                },
            );

            await this.cacheService.delByPattern("mandi:*");

            logger.info("Mandi price sync completed", {
                syncLogId,
                resourceId: targetResourceId,
                triggerType,
                totalFetched,
                totalInserted,
                totalUpdated,
                totalSkipped,
            });

            return {
                syncLogId,
                resourceId: targetResourceId,
                triggerType,
                status,
                startedAt: startedAt.toISOString(),
                completedAt: completedAt.toISOString(),
                totalFetched,
                totalInserted,
                totalUpdated,
                totalSkipped,
                errorMessage: null,
            };
        } catch (error) {
            const completedAt = new Date();
            const message = error instanceof Error ? error.message : String(error);
            await MandiSyncLogModel.updateOne(
                { _id: syncLogId },
                {
                    $set: {
                        status: MANDI_SYNC_STATUS.FAILED,
                        completedAt,
                        errorMessage: message,
                    },
                },
            );
            logger.error("Mandi price sync failed", { syncLogId, resourceId: targetResourceId, error: message });
            throw error;
        } finally {
            this.syncInProgress = false;
        }
    }

    async backfillRecentDays(days = 7, triggeredByUserId: string | null = null): Promise<TMandiSyncResult[]> {
        const safeDays = Math.max(1, Math.min(30, Number(days) || 7));
        const todayIst = getCurrentIstDateStr();
        const results: TMandiSyncResult[] = [];

        for (let offset = 1; offset <= safeDays; offset += 1) {
            const targetDateIso = shiftIsoDate(todayIst, -offset);
            const result = await this.syncGujaratPrices(MANDI_SYNC_TRIGGER.BACKFILL, triggeredByUserId, {
                resourceId: ENV_VARIABLE.DATA_GOV_IN_VARIETY_RESOURCE_ID,
                arrivalDate: targetDateIso,
            });
            results.push(result);
        }

        return results;
    }

    async getSyncLogs(page: number = PAGINATION.DEFAULT_PAGE, limit = 20): Promise<TPaginatedResult<IMandiSyncLogAttributes>> {
        return this.findAllWithPagination(
            {},
            {
                page,
                limit,
                sort: { startedAt: -1 },
                lean: true,
            },
        );
    }
}
