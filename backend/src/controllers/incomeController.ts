import type { NextFunction, Request, Response } from "express";
import { autoInjectable, delay, inject } from "tsyringe";
import { HTTP_STATUS } from "../constants/app";
import { ERROR_MESSAGES } from "../constants/errorMessages";
import { INCOME_SUCCESS_MESSAGES } from "../constants/successMessages";
import { ApiError } from "../helpers/apiError";
import { isAdminUser, sendSuccessResponse } from "../helpers/utils";
import { IncomeService } from "../services/Concrete/incomeService";
import type { IIncomeService, TIncomeFilterReqData } from "../services/Contracts/IIncomeService";
import type { TIncomeCreatePayload, TIncomeUpdatePayload } from "../types";

@autoInjectable()
export class IncomeController {
    constructor(
        @inject(delay(() => IncomeService))
        private incomeService: IIncomeService,
    ) {}

    create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const actorUserId = req.user?.id;
            if (!actorUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const reqData = { ...req.params, ...req.query, ...req.body } as TIncomeCreatePayload;
            const created = await this.incomeService.createIncome(reqData, actorUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.CREATED, INCOME_SUCCESS_MESSAGES.CREATED, created);
        } catch (error) {
            next(error);
        }
    };

    getAll = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TIncomeFilterReqData;

            if (!isAdminUser(req)) {
                reqData.userId = req.user?.id;
            }

            const { where, options } = this.incomeService.getFilter(reqData);
            const records = await this.incomeService.findAll(where, options);
            sendSuccessResponse(res, HTTP_STATUS.OK, INCOME_SUCCESS_MESSAGES.FETCHED, records);
        } catch (error) {
            next(error);
        }
    };

    getAllWithPagination = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TIncomeFilterReqData;

            if (!isAdminUser(req)) {
                reqData.userId = req.user?.id;
            }

            const { where, options } = this.incomeService.getFilter(reqData);
            const paginatedResult = await this.incomeService.findAllWithPagination(where, options);
            sendSuccessResponse(res, HTTP_STATUS.OK, INCOME_SUCCESS_MESSAGES.FETCHED, paginatedResult);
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

            const reqData = { ...req.params, ...req.query, ...req.body } as { id: string; includeDetails?: boolean };
            const record = await this.incomeService.getIncomeById(reqData.id, requesterUserId, isAdminUser(req), reqData.includeDetails !== false);
            sendSuccessResponse(res, HTTP_STATUS.OK, INCOME_SUCCESS_MESSAGES.FETCHED_SINGLE, record);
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

            const reqData = { ...req.params, ...req.query, ...req.body } as TIncomeUpdatePayload;
            const updated = await this.incomeService.updateIncome(reqData, actorUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, INCOME_SUCCESS_MESSAGES.UPDATED, updated);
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
            const result = await this.incomeService.deleteIncome(reqData.id, actorUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, INCOME_SUCCESS_MESSAGES.DELETED, result);
        } catch (error) {
            next(error);
        }
    };
}
