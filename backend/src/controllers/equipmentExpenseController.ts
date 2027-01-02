import type { NextFunction, Request, Response } from "express";
import { autoInjectable, delay, inject } from "tsyringe";
import { HTTP_STATUS } from "../constants/app";
import { ERROR_MESSAGES } from "../constants/errorMessages";
import { EQUIPMENT_EXPENSE_SUCCESS_MESSAGES } from "../constants/successMessages";
import { ApiError } from "../helpers/apiError";
import { isAdminUser, sendSuccessResponse } from "../helpers/utils";
import { EquipmentExpenseService } from "../services/Concrete/equipmentExpenseService";
import type { IEquipmentExpenseService, TEquipmentExpenseFilterReqData } from "../services/Contracts/IEquipmentExpenseService";
import type { TEquipmentExpenseCreatePayload, TEquipmentExpenseUpdatePayload } from "../types";

@autoInjectable()
export class EquipmentExpenseController {
    constructor(
        @inject(delay(() => EquipmentExpenseService))
        private equipmentExpenseService: IEquipmentExpenseService,
    ) {}

    create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const actorUserId = req.user?.id;
            if (!actorUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const reqData = { ...req.params, ...req.query, ...req.body } as TEquipmentExpenseCreatePayload;
            const created = await this.equipmentExpenseService.createExpense(reqData, actorUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.CREATED, EQUIPMENT_EXPENSE_SUCCESS_MESSAGES.CREATED, created);
        } catch (error) {
            next(error);
        }
    };

    getAll = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TEquipmentExpenseFilterReqData;

            if (!isAdminUser(req)) {
                reqData.userId = req.user?.id;
            }

            const { where, options } = this.equipmentExpenseService.getFilter(reqData);
            const records = await this.equipmentExpenseService.findAll(where, options);
            sendSuccessResponse(res, HTTP_STATUS.OK, EQUIPMENT_EXPENSE_SUCCESS_MESSAGES.FETCHED, records);
        } catch (error) {
            next(error);
        }
    };

    getAllWithPagination = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TEquipmentExpenseFilterReqData;

            if (!isAdminUser(req)) {
                reqData.userId = req.user?.id;
            }

            const { where, options } = this.equipmentExpenseService.getFilter(reqData);
            const paginatedResult = await this.equipmentExpenseService.findAllWithPagination(where, options);
            sendSuccessResponse(res, HTTP_STATUS.OK, EQUIPMENT_EXPENSE_SUCCESS_MESSAGES.FETCHED, paginatedResult);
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
            const record = await this.equipmentExpenseService.getExpenseById(reqData.id, requesterUserId, isAdminUser(req), reqData.includeDetails !== false);
            sendSuccessResponse(res, HTTP_STATUS.OK, EQUIPMENT_EXPENSE_SUCCESS_MESSAGES.FETCHED_SINGLE, record);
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

            const reqData = { ...req.params, ...req.query, ...req.body } as TEquipmentExpenseUpdatePayload & { id: string };
            const { id, ...updatePayload } = reqData;
            const updated = await this.equipmentExpenseService.updateExpense(id, updatePayload, actorUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, EQUIPMENT_EXPENSE_SUCCESS_MESSAGES.UPDATED, updated);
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
            const result = await this.equipmentExpenseService.deleteExpense(reqData.id, actorUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, EQUIPMENT_EXPENSE_SUCCESS_MESSAGES.DELETED, result);
        } catch (error) {
            next(error);
        }
    };
}
