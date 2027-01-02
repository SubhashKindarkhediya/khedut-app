import type { NextFunction, Request, Response } from "express";
import { autoInjectable, delay, inject } from "tsyringe";
import { HTTP_STATUS } from "../constants/app";
import { ERROR_MESSAGES } from "../constants/errorMessages";
import { USER_EQUIPMENT_META_SUCCESS_MESSAGES } from "../constants/successMessages";
import { ApiError } from "../helpers/apiError";
import { isAdminUser, sendSuccessResponse } from "../helpers/utils";
import { UserEquipmentMetaService } from "../services/Concrete/userEquipmentMetaService";
import type { IUserEquipmentMetaService } from "../services/Contracts/IUserEquipmentMetaService";
import type { TUserEquipmentMetaContextQuery, TUserEquipmentMetaCreatePayload, TUserEquipmentMetaFilterReqData, TUserEquipmentMetaUpdatePayload } from "../types";

@autoInjectable()
export class UserEquipmentMetaController {
    constructor(
        @inject(delay(() => UserEquipmentMetaService))
        private userEquipmentMetaService: IUserEquipmentMetaService,
    ) {}

    create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const actorUserId = req.user?.id;
            if (!actorUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const reqData = { ...req.params, ...req.query, ...req.body } as TUserEquipmentMetaCreatePayload;
            const created = await this.userEquipmentMetaService.createMeta(reqData, actorUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.CREATED, USER_EQUIPMENT_META_SUCCESS_MESSAGES.CREATED, created);
        } catch (error) {
            next(error);
        }
    };

    getAll = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TUserEquipmentMetaFilterReqData;

            if (!isAdminUser(req)) {
                reqData.ownerUserId = req.user?.id;
            }

            const { filter, options } = this.userEquipmentMetaService.getFilter(reqData);
            const records = await this.userEquipmentMetaService.findAll(filter, options);
            sendSuccessResponse(res, HTTP_STATUS.OK, USER_EQUIPMENT_META_SUCCESS_MESSAGES.FETCHED, records);
        } catch (error) {
            next(error);
        }
    };

    getAllWithPagination = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TUserEquipmentMetaFilterReqData;

            if (!isAdminUser(req)) {
                reqData.ownerUserId = req.user?.id;
            }

            const { filter, options } = this.userEquipmentMetaService.getFilter(reqData);
            const paginatedResult = await this.userEquipmentMetaService.findAllWithPagination(filter, options);
            sendSuccessResponse(res, HTTP_STATUS.OK, USER_EQUIPMENT_META_SUCCESS_MESSAGES.FETCHED, paginatedResult);
        } catch (error) {
            next(error);
        }
    };

    getContext = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const requesterUserId = req.user?.id;
            if (!requesterUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const reqData = { ...req.params, ...req.query, ...req.body } as TUserEquipmentMetaContextQuery;
            const result = await this.userEquipmentMetaService.getContext(reqData, requesterUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, USER_EQUIPMENT_META_SUCCESS_MESSAGES.CONTEXT_FETCHED, result);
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
            const record = await this.userEquipmentMetaService.getMetaById(reqData.id, requesterUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, USER_EQUIPMENT_META_SUCCESS_MESSAGES.FETCHED_SINGLE, record);
        } catch (error) {
            next(error);
        }
    };

    update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const requesterUserId = req.user?.id;
            if (!requesterUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const reqData = { ...req.params, ...req.query, ...req.body } as TUserEquipmentMetaUpdatePayload & { id: string };
            const { id, ...updateData } = reqData;

            const updated = await this.userEquipmentMetaService.updateMeta(id, updateData, requesterUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, USER_EQUIPMENT_META_SUCCESS_MESSAGES.UPDATED, updated);
        } catch (error) {
            next(error);
        }
    };

    delete = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const requesterUserId = req.user?.id;
            if (!requesterUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const reqData = { ...req.params, ...req.query, ...req.body } as { id: string };
            const result = await this.userEquipmentMetaService.softDeleteMeta(reqData.id, requesterUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, USER_EQUIPMENT_META_SUCCESS_MESSAGES.DELETED, result);
        } catch (error) {
            next(error);
        }
    };
}
