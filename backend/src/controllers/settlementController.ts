import type { NextFunction, Request, Response } from "express";
import { autoInjectable, delay, inject } from "tsyringe";
import { HTTP_STATUS } from "../constants/app";
import { ERROR_MESSAGES } from "../constants/errorMessages";
import { SETTLEMENT_SUCCESS_MESSAGES } from "../constants/successMessages";
import { ApiError } from "../helpers/apiError";
import { isAdminUser, sendSuccessResponse } from "../helpers/utils";
import { SettlementService } from "../services/Concrete/settlementService";
import type { ISettlementService, TSettlementFilterReqData } from "../services/Contracts/ISettlementService";
import type { TPartnerSettlementCreatePayload, TPartnerSettlementUpdatePayload, TSettlementCalculateQuery, TSyncLeaseRentPayload } from "../types";

@autoInjectable()
export class SettlementController {
    constructor(
        @inject(delay(() => SettlementService))
        private settlementService: ISettlementService,
    ) {}

    calculate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const requesterUserId = req.user?.id;
            if (!requesterUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const reqData = { ...req.params, ...req.query, ...req.body } as TSettlementCalculateQuery;
            const result = await this.settlementService.calculateSettlement(reqData, requesterUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, SETTLEMENT_SUCCESS_MESSAGES.CALCULATED, result);
        } catch (error) {
            next(error);
        }
    };

    syncLeaseRent = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const actorUserId = req.user?.id;
            if (!actorUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const reqData = { ...req.params, ...req.query, ...req.body } as TSyncLeaseRentPayload;
            const result = await this.settlementService.syncLeaseRentExpense(reqData, actorUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, SETTLEMENT_SUCCESS_MESSAGES.LEASE_SYNCED, result);
        } catch (error) {
            next(error);
        }
    };

    create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const actorUserId = req.user?.id;
            if (!actorUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const reqData = { ...req.params, ...req.query, ...req.body } as TPartnerSettlementCreatePayload;
            const created = await this.settlementService.createSettlement(reqData, actorUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.CREATED, SETTLEMENT_SUCCESS_MESSAGES.CREATED, created);
        } catch (error) {
            next(error);
        }
    };

    getAll = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TSettlementFilterReqData;

            if (!isAdminUser(req)) {
                reqData.userId = req.user?.id;
            }

            const { where, options } = this.settlementService.getFilter(reqData);
            const records = await this.settlementService.findAll(where, options);
            sendSuccessResponse(res, HTTP_STATUS.OK, SETTLEMENT_SUCCESS_MESSAGES.FETCHED, records);
        } catch (error) {
            next(error);
        }
    };

    getAllWithPagination = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TSettlementFilterReqData;

            if (!isAdminUser(req)) {
                reqData.userId = req.user?.id;
            }

            const { where, options } = this.settlementService.getFilter(reqData);
            const paginatedResult = await this.settlementService.findAllWithPagination(where, options);
            sendSuccessResponse(res, HTTP_STATUS.OK, SETTLEMENT_SUCCESS_MESSAGES.FETCHED, paginatedResult);
        } catch (error) {
            next(error);
        }
    };

    getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const requesterUserId = req.user?.id;
            if (!requesterUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const reqData = { ...req.params, ...req.query, ...req.body } as { id: string };
            const record = await this.settlementService.getSettlementById(reqData.id, requesterUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, SETTLEMENT_SUCCESS_MESSAGES.FETCHED_SINGLE, record);
        } catch (error) {
            next(error);
        }
    };

    update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const actorUserId = req.user?.id;
            if (!actorUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const reqData = { ...req.params, ...req.query, ...req.body } as TPartnerSettlementUpdatePayload;
            const updated = await this.settlementService.updateSettlement(reqData, actorUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, SETTLEMENT_SUCCESS_MESSAGES.UPDATED, updated);
        } catch (error) {
            next(error);
        }
    };

    delete = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const actorUserId = req.user?.id;
            if (!actorUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const reqData = { ...req.params, ...req.query, ...req.body } as { id: string };
            const result = await this.settlementService.deleteSettlement(reqData.id, actorUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, SETTLEMENT_SUCCESS_MESSAGES.DELETED, result);
        } catch (error) {
            next(error);
        }
    };
}
