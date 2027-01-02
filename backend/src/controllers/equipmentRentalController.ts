import type { NextFunction, Request, Response } from "express";
import { autoInjectable, delay, inject } from "tsyringe";
import { HTTP_STATUS } from "../constants/app";
import { ERROR_MESSAGES } from "../constants/errorMessages";
import { EQUIPMENT_RENTAL_SUCCESS_MESSAGES } from "../constants/successMessages";
import { ApiError } from "../helpers/apiError";
import { isAdminUser, sendSuccessResponse } from "../helpers/utils";
import { EquipmentRentalService } from "../services/Concrete/equipmentRentalService";
import type { IEquipmentRentalService, TEquipmentRentalFilterReqData } from "../services/Contracts/IEquipmentRentalService";
import type { TEquipmentRentalCreatePayload, TEquipmentRentalUpdatePayload } from "../types";

@autoInjectable()
export class EquipmentRentalController {
    constructor(
        @inject(delay(() => EquipmentRentalService))
        private equipmentRentalService: IEquipmentRentalService,
    ) {}

    create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const actorUserId = req.user?.id;
            if (!actorUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const reqData = { ...req.params, ...req.query, ...req.body } as TEquipmentRentalCreatePayload;
            const created = await this.equipmentRentalService.createRental(reqData, actorUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.CREATED, EQUIPMENT_RENTAL_SUCCESS_MESSAGES.CREATED, created);
        } catch (error) {
            next(error);
        }
    };

    getAll = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TEquipmentRentalFilterReqData;

            if (!isAdminUser(req)) {
                reqData.userId = req.user?.id;
            }

            const { where, options } = this.equipmentRentalService.getFilter(reqData);
            const records = await this.equipmentRentalService.findAll(where, options);
            sendSuccessResponse(res, HTTP_STATUS.OK, EQUIPMENT_RENTAL_SUCCESS_MESSAGES.FETCHED, records);
        } catch (error) {
            next(error);
        }
    };

    getAllWithPagination = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TEquipmentRentalFilterReqData;

            if (!isAdminUser(req)) {
                reqData.userId = req.user?.id;
            }

            const { where, options } = this.equipmentRentalService.getFilter(reqData);
            const paginatedResult = await this.equipmentRentalService.findAllWithPagination(where, options);
            sendSuccessResponse(res, HTTP_STATUS.OK, EQUIPMENT_RENTAL_SUCCESS_MESSAGES.FETCHED, paginatedResult);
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
            const record = await this.equipmentRentalService.getRentalById(reqData.id, requesterUserId, isAdminUser(req), reqData.includeDetails !== false);
            sendSuccessResponse(res, HTTP_STATUS.OK, EQUIPMENT_RENTAL_SUCCESS_MESSAGES.FETCHED_SINGLE, record);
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

            const reqData = { ...req.params, ...req.query, ...req.body } as TEquipmentRentalUpdatePayload & { id: string };
            const { id, ...updatePayload } = reqData;
            const updated = await this.equipmentRentalService.updateRental(id, updatePayload, actorUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, EQUIPMENT_RENTAL_SUCCESS_MESSAGES.UPDATED, updated);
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
            const result = await this.equipmentRentalService.deleteRental(reqData.id, actorUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, EQUIPMENT_RENTAL_SUCCESS_MESSAGES.DELETED, result);
        } catch (error) {
            next(error);
        }
    };
}
