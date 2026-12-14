import type { NextFunction, Request, Response } from "express";
import { autoInjectable, delay, inject } from "tsyringe";
import { HTTP_STATUS } from "../constants/app";
import { ERROR_MESSAGES } from "../constants/errorMessages";
import { EXPENSE_SUCCESS_MESSAGES } from "../constants/successMessages";
import { ApiError } from "../helpers/apiError";
import { isAdminUser, sendSuccessResponse } from "../helpers/utils";
import { ExpenseService } from "../services/Concrete/expenseService";
import type { IExpenseService, TExpenseFilterReqData } from "../services/Contracts/IExpenseService";
import type { TExpenseCreatePayload, TExpenseUpdatePayload } from "../types";

@autoInjectable()
export class ExpenseController {
    constructor(
        @inject(delay(() => ExpenseService))
        private expenseService: IExpenseService,
    ) {}

    create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const actorUserId = req.user?.id;
            if (!actorUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const reqData = { ...req.params, ...req.query, ...req.body } as TExpenseCreatePayload;
            const created = await this.expenseService.createExpense(reqData, actorUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.CREATED, EXPENSE_SUCCESS_MESSAGES.CREATED, created);
        } catch (error) {
            next(error);
        }
    };

    getAll = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TExpenseFilterReqData;

            if (!isAdminUser(req)) {
                reqData.userId = req.user?.id;
            }

            const { where, options } = this.expenseService.getFilter(reqData);
            const records = await this.expenseService.findAll(where, options);
            sendSuccessResponse(res, HTTP_STATUS.OK, EXPENSE_SUCCESS_MESSAGES.FETCHED, records);
        } catch (error) {
            next(error);
        }
    };

    getAllWithPagination = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TExpenseFilterReqData;

            if (!isAdminUser(req)) {
                reqData.userId = req.user?.id;
            }

            const { where, options } = this.expenseService.getFilter(reqData);
            const paginatedResult = await this.expenseService.findAllWithPagination(where, options);
            sendSuccessResponse(res, HTTP_STATUS.OK, EXPENSE_SUCCESS_MESSAGES.FETCHED, paginatedResult);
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
            const record = await this.expenseService.getExpenseById(reqData.id, requesterUserId, isAdminUser(req), reqData.includeDetails !== false);
            sendSuccessResponse(res, HTTP_STATUS.OK, EXPENSE_SUCCESS_MESSAGES.FETCHED_SINGLE, record);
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

            const reqData = { ...req.params, ...req.query, ...req.body } as TExpenseUpdatePayload;
            const updated = await this.expenseService.updateExpense(reqData, actorUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, EXPENSE_SUCCESS_MESSAGES.UPDATED, updated);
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
            const result = await this.expenseService.deleteExpense(reqData.id, actorUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, EXPENSE_SUCCESS_MESSAGES.DELETED, result);
        } catch (error) {
            next(error);
        }
    };
}
