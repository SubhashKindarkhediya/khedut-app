import type { NextFunction, Request, Response } from "express";
import { autoInjectable, delay, inject } from "tsyringe";
import { HTTP_STATUS, type MANDI_PRICE_UNIT, MANDI_SYNC_TRIGGER } from "../constants/app";
import { ERROR_MESSAGES } from "../constants/errorMessages";
import { MANDI_SUCCESS_MESSAGES } from "../constants/successMessages";
import { ApiError } from "../helpers/apiError";
import { sendSuccessResponse } from "../helpers/utils";
import { MandiService } from "../services/Concrete/mandiService";
import { MandiSyncService } from "../services/Concrete/mandiSyncService";
import type { IMandiService } from "../services/Contracts/IMandiService";
import type { IMandiSyncService } from "../services/Contracts/IMandiSyncService";
import type { TMandiCommoditiesQuery, TMandiCompareQuery, TMandiHistoryQuery, TMandiPricesByYardsQuery, TMandiSyncTriggerPayload, TMandiUpdatePreferencesPayload, TMandiYardsQuery } from "../types";

@autoInjectable()
export class MandiController {
    constructor(
        @inject(delay(() => MandiService))
        private readonly mandiService: IMandiService,
        @inject(delay(() => MandiSyncService))
        private readonly mandiSyncService: IMandiSyncService,
    ) {}

    private requireUserId(req: Request): string {
        if (!req.user?.id) {
            throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
        }
        return req.user.id;
    }

    getDistricts = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = this.requireUserId(req);
            const result = await this.mandiService.getDistricts(userId);
            sendSuccessResponse(res, HTTP_STATUS.OK, MANDI_SUCCESS_MESSAGES.DISTRICTS_FETCHED, result);
        } catch (error) {
            next(error);
        }
    };

    getYards = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = this.requireUserId(req);
            const reqData = { ...req.params, ...req.query, ...req.body } as TMandiYardsQuery;
            const result = await this.mandiService.getYards(reqData, userId);
            sendSuccessResponse(res, HTTP_STATUS.OK, MANDI_SUCCESS_MESSAGES.YARDS_FETCHED, result);
        } catch (error) {
            next(error);
        }
    };

    getYardById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = this.requireUserId(req);
            const reqData = { ...req.params, ...req.query, ...req.body } as { yardId: string };
            const result = await this.mandiService.getYardById(reqData.yardId, userId);
            sendSuccessResponse(res, HTTP_STATUS.OK, MANDI_SUCCESS_MESSAGES.YARD_FETCHED, result);
        } catch (error) {
            next(error);
        }
    };

    getCommodities = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = this.requireUserId(req);
            const reqData = { ...req.params, ...req.query, ...req.body } as TMandiCommoditiesQuery;
            const result = await this.mandiService.getCommodities(reqData, userId);
            sendSuccessResponse(res, HTTP_STATUS.OK, MANDI_SUCCESS_MESSAGES.COMMODITIES_FETCHED, result);
        } catch (error) {
            next(error);
        }
    };

    getCommodityCategories = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            this.requireUserId(req);
            const result = await this.mandiService.getCommodityCategories();
            sendSuccessResponse(res, HTTP_STATUS.OK, MANDI_SUCCESS_MESSAGES.CATEGORIES_FETCHED, result);
        } catch (error) {
            next(error);
        }
    };

    getPricesByYards = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = this.requireUserId(req);
            const reqData = { ...req.params, ...req.query, ...req.body } as TMandiPricesByYardsQuery;
            const result = await this.mandiService.getPricesByYards(reqData, userId);
            sendSuccessResponse(res, HTTP_STATUS.OK, MANDI_SUCCESS_MESSAGES.YARD_PRICES_FETCHED, result);
        } catch (error) {
            next(error);
        }
    };

    getYardPrices = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = this.requireUserId(req);
            const reqData = { ...req.params, ...req.query, ...req.body } as {
                yardId: string;
                date?: string;
                unit?: MANDI_PRICE_UNIT;
                search?: string;
            };
            const result = await this.mandiService.getYardPrices(reqData.yardId, reqData, userId);
            sendSuccessResponse(res, HTTP_STATUS.OK, MANDI_SUCCESS_MESSAGES.YARD_PRICES_FETCHED, result);
        } catch (error) {
            next(error);
        }
    };

    compareCommodityPrices = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = this.requireUserId(req);
            const reqData = { ...req.params, ...req.query, ...req.body } as TMandiCompareQuery & { commodityId: string };
            const { commodityId, ...query } = reqData;
            const result = await this.mandiService.compareCommodityPrices(commodityId, query, userId);
            sendSuccessResponse(res, HTTP_STATUS.OK, MANDI_SUCCESS_MESSAGES.COMMODITY_COMPARE_FETCHED, result);
        } catch (error) {
            next(error);
        }
    };

    getPriceHistory = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = this.requireUserId(req);
            const reqData = { ...req.params, ...req.query, ...req.body } as TMandiHistoryQuery;
            const result = await this.mandiService.getPriceHistory(reqData, userId);
            sendSuccessResponse(res, HTTP_STATUS.OK, MANDI_SUCCESS_MESSAGES.PRICE_HISTORY_FETCHED, result);
        } catch (error) {
            next(error);
        }
    };

    getMyCropPrices = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = this.requireUserId(req);
            const reqData = { ...req.params, ...req.query, ...req.body } as { unit?: MANDI_PRICE_UNIT };
            const result = await this.mandiService.getMyCropPrices(userId, reqData.unit);
            sendSuccessResponse(res, HTTP_STATUS.OK, MANDI_SUCCESS_MESSAGES.MY_CROP_PRICES_FETCHED, result);
        } catch (error) {
            next(error);
        }
    };

    getPreferences = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = this.requireUserId(req);
            const result = await this.mandiService.getPreferences(userId);
            sendSuccessResponse(res, HTTP_STATUS.OK, MANDI_SUCCESS_MESSAGES.PREFERENCES_FETCHED, result);
        } catch (error) {
            next(error);
        }
    };

    updatePreferences = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = this.requireUserId(req);
            const reqData = { ...req.params, ...req.query, ...req.body } as TMandiUpdatePreferencesPayload;
            const result = await this.mandiService.updatePreferences(userId, reqData);
            sendSuccessResponse(res, HTTP_STATUS.OK, MANDI_SUCCESS_MESSAGES.PREFERENCES_UPDATED, result);
        } catch (error) {
            next(error);
        }
    };

    toggleFavoriteYard = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = this.requireUserId(req);
            const reqData = { ...req.params, ...req.query, ...req.body } as { yardId: string };
            const result = await this.mandiService.toggleFavoriteYard(userId, reqData.yardId);
            sendSuccessResponse(res, HTTP_STATUS.OK, MANDI_SUCCESS_MESSAGES.PREFERENCES_UPDATED, result);
        } catch (error) {
            next(error);
        }
    };

    toggleFavoriteCommodity = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = this.requireUserId(req);
            const reqData = { ...req.params, ...req.query, ...req.body } as { commodityId: string };
            const result = await this.mandiService.toggleFavoriteCommodity(userId, reqData.commodityId);
            sendSuccessResponse(res, HTTP_STATUS.OK, MANDI_SUCCESS_MESSAGES.PREFERENCES_UPDATED, result);
        } catch (error) {
            next(error);
        }
    };

    triggerSync = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = this.requireUserId(req);
            const reqData = { ...req.params, ...req.query, ...req.body } as TMandiSyncTriggerPayload;
            const result = reqData.backfillDays
                ? await this.mandiSyncService.backfillRecentDays(reqData.backfillDays, userId)
                : await this.mandiSyncService.syncGujaratPrices(MANDI_SYNC_TRIGGER.MANUAL, userId, reqData);

            sendSuccessResponse(res, HTTP_STATUS.OK, MANDI_SUCCESS_MESSAGES.SYNC_TRIGGERED, result);
        } catch (error) {
            next(error);
        }
    };

    getSyncLogs = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            this.requireUserId(req);
            const reqData = { ...req.params, ...req.query, ...req.body } as { page?: number; limit?: number };
            const result = await this.mandiSyncService.getSyncLogs(reqData.page, reqData.limit);
            sendSuccessResponse(res, HTTP_STATUS.OK, MANDI_SUCCESS_MESSAGES.SYNC_LOGS_FETCHED, result);
        } catch (error) {
            next(error);
        }
    };
}
