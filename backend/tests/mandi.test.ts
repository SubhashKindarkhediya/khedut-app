import "reflect-metadata";
import type { NextFunction, Request, Response } from "express";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HTTP_STATUS, MANDI_PRICE_UNIT, MANDI_SORT_BY, MANDI_SORT_ORDER, MANDI_SYNC_STATUS, MANDI_SYNC_TRIGGER, USER_TYPE } from "../src/constants/app";
import { MandiController } from "../src/controllers/mandiController";
import { ApiError } from "../src/helpers/apiError";
import { authorizeRoles } from "../src/middlewares/authorizeRoles";
import { MandiCommodityModel } from "../src/models/mongodb/mandiCommodityModel";
import { MandiPriceModel } from "../src/models/mongodb/mandiPriceModel";
import { MandiSyncLogModel } from "../src/models/mongodb/mandiSyncLogModel";
import { MandiYardModel } from "../src/models/mongodb/mandiYardModel";
import { UserMandiPreferenceModel } from "../src/models/mongodb/userMandiPreferenceModel";
import { Crop } from "../src/models/psql/cropModel";
import { User } from "../src/models/psql/userModel";
import { MandiService } from "../src/services/Concrete/mandiService";
import { MandiSyncService } from "../src/services/Concrete/mandiSyncService";
import type { ICacheService } from "../src/services/Contracts/ICacheService";
import { DataGovAgmarknetProvider, type TFetchLike } from "../src/services/Mandi/DataGovAgmarknetProvider";
import {
    buildConvertedPrices,
    compareMandiSortItems,
    convertQuintalValue,
    getCommoditySearchTerms,
    getCurrentIstDateStr,
    getDistrictDistanceTier,
    inferYardGujaratiName,
    matchCommoditySpec,
    normalizeDistrictMeta,
    parseAgmarknetDate,
    parseRawAgmarknetRow,
} from "../src/services/Mandi/mandiMappings";
import { mandiValidator } from "../src/validations/mandiValidator";

const makeCacheMock = (): ICacheService => ({
    isEnabled: () => false,
    get: vi.fn().mockResolvedValue(null),
    set: vi.fn().mockResolvedValue(false),
    del: vi.fn().mockResolvedValue(0),
    delByPattern: vi.fn().mockResolvedValue(0),
});

const makeLeanChain = <T>(result: T) => {
    const chain = {
        sort: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue(result),
    };
    return chain;
};

describe("Mandi Rates Module — Backend Automated Tests", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it("1. Gujarat data fetch uses correct lowercase/PascalCase filters and parses records", async () => {
        const calledUrls: string[] = [];
        const fetchMock: TFetchLike = vi.fn(async (input) => {
            const url = String(input);
            calledUrls.push(url);
            if (url.includes("9ef84268-d588-465a-a308-a864a43d0070")) {
                return new Response(
                    JSON.stringify({
                        total: 1,
                        records: [
                            {
                                state: "Gujarat",
                                district: "Rajkot",
                                market: "Gondal APMC",
                                commodity: "Groundnut",
                                variety: "Bold",
                                grade: "FAQ",
                                arrival_date: "01/01/2027",
                                min_price: 5000,
                                max_price: 6200,
                                modal_price: 5750,
                            },
                        ],
                    }),
                    { status: 200 },
                );
            }
            return new Response(
                JSON.stringify({
                    total: 1,
                    records: [
                        {
                            State: "Gujarat",
                            District: "Banaskanth",
                            Market: "Deesa APMC",
                            Commodity: "Cummin Seed(Jeera)",
                            Variety: "Unjha",
                            Grade: "FAQ",
                            Arrival_Date: "31/12/2026",
                            Min_Price: "22000",
                            Max_Price: "24500",
                            Modal_Price: "23500",
                            Commodity_Code: 137,
                        },
                    ],
                }),
                { status: 200 },
            );
        });

        const provider = new DataGovAgmarknetProvider({ apiKey: "test-key", maxRetries: 0 }, fetchMock);
        const daily = await provider.fetchGujaratPrices({ state: "Gujarat" });
        const variety = await provider.fetchGujaratPrices({ arrivalDateIso: "2026-12-31", state: "Gujarat" });

        expect(calledUrls[0]).toContain("filters%5Bstate%5D=Gujarat");
        expect(calledUrls[1]).toContain("filters%5BState%5D=Gujarat");
        expect(calledUrls[1]).toContain("filters%5BArrival_Date%5D=31%2F12%2F2026");

        expect(daily.records).toHaveLength(1);
        expect(daily.records[0].market).toBe("Gondal APMC");
        expect(daily.records[0].modalPricePerQuintal).toBe(5750);
        expect(daily.records[0].arrivalQuantity).toBeNull();

        expect(variety.records).toHaveLength(1);
        expect(variety.records[0].arrivalDateStr).toBe("2026-12-31");
        expect(normalizeDistrictMeta(variety.records[0].district).district).toBe("Banaskantha");
        expect(normalizeDistrictMeta(variety.records[0].district).districtGujarati).toBe("બનાસકાંઠા");
        expect(normalizeDistrictMeta("Junagarh").district).toBe("Junagadh");
        expect(normalizeDistrictMeta("Junagarh").districtGujarati).toBe("જૂનાગઢ");
        expect(inferYardGujaratiName("Rajkot(Veg.Sub Yard) APMC", "રાજકોટ")).toBe("રાજકોટ (શાકભાજી યાર્ડ)");
        expect(inferYardGujaratiName("The Agricultural Produce Market Committee-Amreli", "અમરેલી")).toBe("અમરેલી માર્કેટ યાર્ડ");
        expect(matchCommoditySpec("Red gram/Arhar/Tur(whole)")?.nameGujarati).toBe("તુવેર");
        expect(matchCommoditySpec("Soanf")?.nameGujarati).toBe("વરિયાળી");
        expect(getDistrictDistanceTier("RAJKOT", "RAJKOT").tier).toBe(0);
        expect(getDistrictDistanceTier("RAJKOT", "MORBI").tier).toBe(1);
        expect(getDistrictDistanceTier("RAJKOT", "VALSAD").tier).toBe(2);
        expect(getCommoditySearchTerms("Groundnut", "મગફળી", [])).toContain("magfali");
        expect(getCommoditySearchTerms("Cumin Seed", "જીરું", [])).toContain("jeera");
    });

    it("2. API pagination fetches multiple pages until offset reaches total", async () => {
        const fetchMock: TFetchLike = vi
            .fn()
            .mockResolvedValueOnce(
                new Response(
                    JSON.stringify({
                        total: 3,
                        records: [
                            { state: "Gujarat", district: "Rajkot", market: "Rajkot APMC", commodity: "Wheat", arrival_date: "01/01/2027", min_price: 2400, max_price: 2600, modal_price: 2500 },
                            { state: "Gujarat", district: "Rajkot", market: "Gondal APMC", commodity: "Wheat", arrival_date: "01/01/2027", min_price: 2450, max_price: 2650, modal_price: 2550 },
                        ],
                    }),
                    { status: 200 },
                ),
            )
            .mockResolvedValueOnce(
                new Response(
                    JSON.stringify({
                        total: 3,
                        records: [
                            { state: "Gujarat", district: "Amreli", market: "Amreli APMC", commodity: "Cotton", arrival_date: "01/01/2027", min_price: 7000, max_price: 7600, modal_price: 7300 },
                        ],
                    }),
                    { status: 200 },
                ),
            );

        const provider = new DataGovAgmarknetProvider({ apiKey: "test-key", maxRetries: 0 }, fetchMock);
        const result = await provider.fetchGujaratPrices({ pageSize: 2 });

        expect(result.pagesFetched).toBe(2);
        expect(result.totalReported).toBe(3);
        expect(result.records).toHaveLength(3);
    });

    it("3. API error handling skips malformed rows and throws ApiError on invalid API responses", async () => {
        const invalidRow = parseRawAgmarknetRow({ state: "Gujarat", market: "Rajkot APMC", commodity: "Wheat", arrival_date: "bad-date", modal_price: -10 }, "9ef84268");
        expect(invalidRow).toBeNull();

        const fetchMock: TFetchLike = vi.fn().mockResolvedValueOnce(new Response("Unauthorized key", { status: 403 }));
        const provider = new DataGovAgmarknetProvider({ apiKey: "bad-key", maxRetries: 0 }, fetchMock);
        await expect(provider.fetchGujaratPrices()).rejects.toThrow(ApiError);
    });

    it("4. API timeout and 429 rate limit retry cleanly before succeeding or failing", async () => {
        const fetchRetrySuccess: TFetchLike = vi
            .fn()
            .mockResolvedValueOnce(new Response("Too Many Requests", { status: 429, headers: { "retry-after": "0" } }))
            .mockRejectedValueOnce(new DOMException("The operation was aborted due to timeout", "TimeoutError"))
            .mockResolvedValueOnce(
                new Response(
                    JSON.stringify({
                        total: 1,
                        records: [
                            {
                                state: "Gujarat",
                                district: "Mehsana",
                                market: "Unjha APMC",
                                commodity: "Cummin Seed(Jeera)",
                                arrival_date: "01/01/2027",
                                min_price: 20000,
                                max_price: 24000,
                                modal_price: 22500,
                            },
                        ],
                    }),
                    { status: 200 },
                ),
            );

        const provider = new DataGovAgmarknetProvider({ apiKey: "test-key", timeoutMs: 500, maxRetries: 2 }, fetchRetrySuccess);
        const okRes = await provider.fetchGujaratPrices();
        expect(okRes.records).toHaveLength(1);
        expect(fetchRetrySuccess).toHaveBeenCalledTimes(3);

        const alwaysTimeout: TFetchLike = vi.fn().mockRejectedValue(new DOMException("TimeoutError", "TimeoutError"));
        const timeoutProvider = new DataGovAgmarknetProvider({ apiKey: "test-key", timeoutMs: 50, maxRetries: 0 }, alwaysTimeout);
        await expect(timeoutProvider.fetchGujaratPrices()).rejects.toThrow();
    });

    it("5 & 6. Duplicate prevention, idempotent MongoDB upsert, and concurrent sync lock", async () => {
        const yardId = "65b111111111111111111111";
        const commId = "65b222222222222222222222";
        const syncLogId = "65b333333333333333333333";

        vi.spyOn(MandiSyncLogModel, "create").mockResolvedValue({ _id: syncLogId, id: syncLogId } as never);
        vi.spyOn(MandiSyncLogModel, "updateOne").mockResolvedValue({ acknowledged: true } as never);
        vi.spyOn(MandiCommodityModel, "bulkWrite").mockResolvedValue({} as never);
        vi.spyOn(MandiCommodityModel, "find").mockReturnValue(makeLeanChain([{ id: commId, name: "Groundnut", normalizedName: "GROUNDNUT", aliases: ["GROUNDNUT"] }]) as never);
        vi.spyOn(MandiYardModel, "find").mockReturnValue(makeLeanChain([{ id: yardId, state: "Gujarat", name: "Gondal APMC", normalizedName: "GONDAL APMC" }]) as never);
        vi.spyOn(MandiYardModel, "bulkWrite").mockResolvedValue({} as never);

        const priceBulkSpy = vi.spyOn(MandiPriceModel, "bulkWrite").mockResolvedValue({
            upsertedCount: 1,
            modifiedCount: 0,
        } as never);

        let resolveSlowFetch!: (val: unknown) => void;
        const slowProvider = {
            fetchGujaratPrices: vi
                .fn()
                .mockImplementationOnce(() => {
                    return {
                        resourceId: "9ef84268-d588-465a-a308-a864a43d0070",
                        totalReported: 1,
                        skippedCount: 0,
                        pagesFetched: 1,
                        records: [
                            {
                                state: "Gujarat",
                                district: "Rajkot",
                                market: "Gondal APMC",
                                commodity: "Groundnut",
                                variety: "Bold",
                                grade: "FAQ",
                                arrivalDateStr: "2027-01-01",
                                arrivalDate: new Date("2027-01-01T00:00:00.000Z"),
                                minPricePerQuintal: 5000,
                                maxPricePerQuintal: 6000,
                                modalPricePerQuintal: 5500,
                                arrivalQuantity: null,
                                sourceResourceId: "9ef84268-d588-465a-a308-a864a43d0070",
                                sourceRecordId: null,
                            },
                        ],
                    };
                })
                .mockImplementationOnce(
                    () =>
                        new Promise((resolve) => {
                            resolveSlowFetch = resolve;
                        }),
                ),
        };

        const syncService = new MandiSyncService(makeCacheMock());
        syncService.setProvider(slowProvider);
        const firstRun = await syncService.syncGujaratPrices(MANDI_SYNC_TRIGGER.MANUAL, "admin-1");

        expect(firstRun.status).toBe(MANDI_SYNC_STATUS.SUCCESS);
        expect(firstRun.totalInserted).toBe(1);
        const opsArg = priceBulkSpy.mock.calls[0]?.[0] as Array<{ updateOne: { filter: Record<string, unknown>; upsert: boolean } }>;
        expect(opsArg[0].updateOne.upsert).toBe(true);
        expect(opsArg[0].updateOne.filter).toEqual({
            yardId,
            commodityId: commId,
            normalizedVariety: "BOLD",
            normalizedGrade: "FAQ",
            arrivalDateStr: "2027-01-01",
        });

        // Concurrent lock test
        const pendingRun = syncService.syncGujaratPrices(MANDI_SYNC_TRIGGER.CRON);
        await expect(syncService.syncGujaratPrices(MANDI_SYNC_TRIGGER.MANUAL)).rejects.toMatchObject({
            statusCode: HTTP_STATUS.CONFLICT,
        });
        resolveSlowFetch({
            resourceId: "9ef84268-d588-465a-a308-a864a43d0070",
            totalReported: 0,
            skippedCount: 0,
            pagesFetched: 1,
            records: [],
        });
        await pendingRun;
    });

    it("7. ₹/quintal to ₹/20 kg (મણ) conversion preserves original quintal fields", () => {
        expect(convertQuintalValue(5000, MANDI_PRICE_UNIT.MAN)).toBe(1000);
        expect(convertQuintalValue(5000, MANDI_PRICE_UNIT.QUINTAL)).toBe(5000);

        const converted = buildConvertedPrices(4500, 5500, 5000, MANDI_PRICE_UNIT.MAN);
        expect(converted.unit).toBe(MANDI_PRICE_UNIT.MAN);
        expect(converted.unitLabelGujarati).toBe("મણ (20 kg)");
        expect(converted.minPrice).toBe(900);
        expect(converted.maxPrice).toBe(1100);
        expect(converted.modalPrice).toBe(1000);
        expect(converted.minPricePerQuintal).toBe(4500);
        expect(converted.modalPricePerQuintal).toBe(5000);
    });

    it("8. Missing today's data falls back cleanly to latest available price and flags 'છેલ્લો ઉપલબ્ધ ભાવ'", async () => {
        const yardId = "65b111111111111111111111";
        const commId = "65b222222222222222222222";
        const todayStr = getCurrentIstDateStr();
        const yesterdayParsed = parseAgmarknetDate("2025-12-20");
        const oldDateStr = yesterdayParsed?.arrivalDateStr || "2025-12-20";

        vi.spyOn(User, "findByPk").mockResolvedValue({ district: "Rajkot", state: "Gujarat" } as never);
        vi.spyOn(Crop, "findAll").mockResolvedValue([] as never);
        vi.spyOn(UserMandiPreferenceModel, "findOne").mockReturnValue(makeLeanChain(null) as never);
        vi.spyOn(MandiYardModel, "findById").mockReturnValue(
            makeLeanChain({
                id: yardId,
                name: "Gondal APMC",
                normalizedName: "GONDAL APMC",
                nameGujarati: "ગોંડલ માર્કેટ યાર્ડ",
                district: "Rajkot",
                normalizedDistrict: "RAJKOT",
                districtGujarati: "રાજકોટ",
                state: "Gujarat",
            }) as never,
        );

        vi.spyOn(MandiPriceModel, "findOne").mockReturnValue(makeLeanChain({ arrivalDateStr: oldDateStr }) as never);
        vi.spyOn(MandiPriceModel, "countDocuments").mockResolvedValue(0 as never);
        vi.spyOn(MandiPriceModel, "find")
            .mockReturnValueOnce(
                makeLeanChain([
                    {
                        id: "p1",
                        yardId,
                        commodityId: commId,
                        variety: "Bold",
                        normalizedVariety: "BOLD",
                        grade: "FAQ",
                        normalizedGrade: "FAQ",
                        arrivalDateStr: oldDateStr,
                        minPricePerQuintal: 5000,
                        maxPricePerQuintal: 6000,
                        modalPricePerQuintal: 5500,
                        arrivalQuantity: null,
                        fetchedAt: new Date(),
                        source: "DATA_GOV_AGMARKNET",
                    },
                ]) as never,
            )
            .mockReturnValueOnce(makeLeanChain([]) as never);

        vi.spyOn(MandiCommodityModel, "find").mockReturnValue(makeLeanChain([{ id: commId, name: "Groundnut", nameGujarati: "મગફળી", category: "OILSEEDS", categoryGujarati: "તેલીબિયાં" }]) as never);

        const mandiService = new MandiService(makeCacheMock());
        const res = await mandiService.getYardPrices(yardId, { date: todayStr, unit: MANDI_PRICE_UNIT.MAN }, "user-1");

        expect(res.isShowingFallbackLatest).toBe(true);
        expect(res.latestArrivalDate).toBe(oldDateStr);
        expect(res.records).toHaveLength(1);
        expect(res.records[0].isTodayPrice).toBe(false);
        expect(res.records[0].priceStatusLabel).toBe("છેલ્લો ઉપલબ્ધ ભાવ");
        expect(res.records[0].prices.modalPrice).toBe(1100);
    });

    it("9. Historical price comparison calculates delta/percent and flags insufficient data accurately", async () => {
        const yardId = "65b111111111111111111111";
        const commId = "65b222222222222222222222";

        vi.spyOn(User, "findByPk").mockResolvedValue({ district: "Rajkot" } as never);
        vi.spyOn(Crop, "findAll").mockResolvedValue([] as never);
        vi.spyOn(UserMandiPreferenceModel, "findOne").mockReturnValue(makeLeanChain(null) as never);
        vi.spyOn(MandiYardModel, "findById").mockReturnValue(
            makeLeanChain({ id: yardId, name: "Rajkot APMC", normalizedName: "RAJKOT APMC", district: "Rajkot", normalizedDistrict: "RAJKOT", state: "Gujarat" }) as never,
        );
        vi.spyOn(MandiCommodityModel, "findById").mockReturnValue(makeLeanChain({ id: commId, name: "Cotton", nameGujarati: "કપાસ", category: "FIBRE" }) as never);

        vi.spyOn(MandiPriceModel, "findOne").mockReturnValue(makeLeanChain({ normalizedVariety: "SHANKAR 6", normalizedGrade: "FAQ" }) as never);
        vi.spyOn(MandiPriceModel, "find").mockReturnValueOnce(
            makeLeanChain([
                { arrivalDateStr: "2027-01-01", minPricePerQuintal: 7000, maxPricePerQuintal: 7600, modalPricePerQuintal: 7500, variety: "Shankar 6", grade: "FAQ" },
                { arrivalDateStr: "2026-12-31", minPricePerQuintal: 6800, maxPricePerQuintal: 7300, modalPricePerQuintal: 7000, variety: "Shankar 6", grade: "FAQ" },
            ]) as never,
        );

        const mandiService = new MandiService(makeCacheMock());
        const history = await mandiService.getPriceHistory({ yardId, commodityId: commId, fromDate: "2026-12-20", toDate: "2027-01-01", unit: MANDI_PRICE_UNIT.MAN }, "user-1");

        expect(history.hasEnoughData).toBe(true);
        expect(history.latest?.modalPrice).toBe(1500); // 7500 / 5
        expect(history.previous?.modalPrice).toBe(1400); // 7000 / 5
        expect(history.changeAmount).toBe(100);
        expect(history.changePercent).toBe(7.14);

        // Single record => insufficient data
        vi.spyOn(MandiPriceModel, "findOne").mockReturnValue(makeLeanChain({ normalizedVariety: "SHANKAR 6", normalizedGrade: "FAQ" }) as never);
        vi.spyOn(MandiPriceModel, "find").mockReturnValueOnce(
            makeLeanChain([{ arrivalDateStr: "2027-01-01", minPricePerQuintal: 7000, maxPricePerQuintal: 7600, modalPricePerQuintal: 7500, variety: "Shankar 6", grade: "FAQ" }]) as never,
        );

        const insufficient = await mandiService.getPriceHistory({ yardId, commodityId: commId, fromDate: "2027-01-01", toDate: "2027-01-01" }, "user-1");
        expect(insufficient.hasEnoughData).toBe(false);
        expect(insufficient.insufficientDataMessage).toBe("પૂરતો ડેટા ઉપલબ્ધ નથી");
    });

    it("10. Favorite yard toggling updates user preferences cleanly", async () => {
        const yardId = "65b111111111111111111111";
        vi.spyOn(MandiYardModel, "findById").mockReturnValue(makeLeanChain({ id: yardId, name: "Unjha APMC" }) as never);
        vi.spyOn(UserMandiPreferenceModel, "findOne").mockReturnValue(makeLeanChain({ userId: "user-1", favoriteYardIds: [], favoriteCommodityIds: [], preferredUnit: MANDI_PRICE_UNIT.MAN }) as never);
        const upsertSpy = vi
            .spyOn(UserMandiPreferenceModel, "findOneAndUpdate")
            .mockReturnValue(makeLeanChain({ userId: "user-1", favoriteYardIds: [yardId], favoriteCommodityIds: [], preferredUnit: MANDI_PRICE_UNIT.MAN }) as never);

        const mandiService = new MandiService(makeCacheMock());
        const updated = await mandiService.toggleFavoriteYard("user-1", yardId);

        expect(upsertSpy).toHaveBeenCalledTimes(1);
        expect(updated.favoriteYardIds).toContain(yardId);
    });

    it("11. Commodity comparison sorts highest-to-lowest and lowest-to-highest properly", () => {
        const items = [
            { yardName: "Amreli", modalPricePerQuintal: 5200, minPricePerQuintal: 4800, maxPricePerQuintal: 5500 },
            { yardName: "Gondal", modalPricePerQuintal: 6000, minPricePerQuintal: 5500, maxPricePerQuintal: 6300 },
            { yardName: "Rajkot", modalPricePerQuintal: 5600, minPricePerQuintal: 5200, maxPricePerQuintal: 5900 },
        ];

        const descSorted = [...items].sort((a, b) => compareMandiSortItems(a, b, MANDI_SORT_BY.MODAL_PRICE, MANDI_SORT_ORDER.DESC));
        expect(descSorted.map((i) => i.yardName)).toEqual(["Gondal", "Rajkot", "Amreli"]);

        const ascSorted = [...items].sort((a, b) => compareMandiSortItems(a, b, MANDI_SORT_BY.MODAL_PRICE, MANDI_SORT_ORDER.ASC));
        expect(ascSorted.map((i) => i.yardName)).toEqual(["Amreli", "Rajkot", "Gondal"]);
    });

    it("12. Admin-only manual sync authorization blocks FARMER and allows ADMIN", () => {
        const guard = authorizeRoles(USER_TYPE.ADMIN, USER_TYPE.SUB_ADMIN);

        const nextUnauth = vi.fn() as unknown as NextFunction;
        guard({} as Request, {} as Response, nextUnauth);
        expect((nextUnauth as unknown as ReturnType<typeof vi.fn>).mock.calls[0]?.[0]).toMatchObject({ statusCode: HTTP_STATUS.UNAUTHORIZED });

        const nextFarmer = vi.fn() as unknown as NextFunction;
        guard({ user: { id: "u1", phone: "9999999999", userType: USER_TYPE.FARMER } } as Request, {} as Response, nextFarmer);
        expect((nextFarmer as unknown as ReturnType<typeof vi.fn>).mock.calls[0]?.[0]).toMatchObject({ statusCode: HTTP_STATUS.FORBIDDEN });

        const nextAdmin = vi.fn() as unknown as NextFunction;
        guard({ user: { id: "a1", phone: "8888888888", userType: USER_TYPE.ADMIN } } as Request, {} as Response, nextAdmin);
        expect((nextAdmin as unknown as ReturnType<typeof vi.fn>).mock.calls[0]?.[0]).toBeUndefined();
    });

    it("13. API Joi validation rejects malformed ObjectIds and invalid date formats", () => {
        const nextBadId = vi.fn() as unknown as NextFunction;
        mandiValidator.getYardPricesValidator({ params: { yardId: "not-an-id" }, query: {}, body: {} } as unknown as Request, {} as Response, nextBadId);
        expect((nextBadId as unknown as ReturnType<typeof vi.fn>).mock.calls[0]?.[0]).toMatchObject({ statusCode: HTTP_STATUS.BAD_REQUEST });

        const nextBadDate = vi.fn() as unknown as NextFunction;
        mandiValidator.getPricesByYardsValidator({ params: {}, query: { date: "01/01/2027" }, body: {} } as unknown as Request, {} as Response, nextBadDate);
        expect((nextBadDate as unknown as ReturnType<typeof vi.fn>).mock.calls[0]?.[0]).toMatchObject({ statusCode: HTTP_STATUS.BAD_REQUEST });

        const nextValid = vi.fn() as unknown as NextFunction;
        const reqValid = { params: { yardId: "65b111111111111111111111" }, query: { date: "2027-01-01", unit: "MAN" }, body: {} } as unknown as Request;
        mandiValidator.getYardPricesValidator(reqValid, {} as Response, nextValid);
        expect((nextValid as unknown as ReturnType<typeof vi.fn>).mock.calls[0]?.[0]).toBeUndefined();
    });

    it("14. DI container resolves MandiService, MandiSyncService, and MandiController cleanly", () => {
        expect(() => container.resolve(MandiService)).not.toThrow();
        expect(() => container.resolve(MandiSyncService)).not.toThrow();
        expect(() => container.resolve(MandiController)).not.toThrow();
    });
});
