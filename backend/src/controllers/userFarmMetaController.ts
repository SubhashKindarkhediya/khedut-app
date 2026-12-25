import type { NextFunction, Request, Response } from "express";
import { autoInjectable, delay, inject } from "tsyringe";
import { HTTP_STATUS } from "../constants/app";
import { ERROR_MESSAGES } from "../constants/errorMessages";
import { USER_FARM_META_SUCCESS_MESSAGES } from "../constants/successMessages";
import { ApiError } from "../helpers/apiError";
import { isAdminUser, sendSuccessResponse } from "../helpers/utils";
import { UserFarmMetaService } from "../services/Concrete/userFarmMetaService";
import type { IUserFarmMetaService } from "../services/Contracts/IUserFarmMetaService";
import type {
    TUserFarmMetaCarryForwardPayload,
    TUserFarmMetaContextQuery,
    TUserFarmMetaCreatePayload,
    TUserFarmMetaFilterReqData,
    TUserFarmMetaStatusUpdatePayload,
    TUserFarmMetaTransferPayload,
    TUserFarmMetaUpdatePayload,
} from "../types";

@autoInjectable()
export class UserFarmMetaController {
    constructor(
        @inject(delay(() => UserFarmMetaService))
        private userFarmMetaService: IUserFarmMetaService,
    ) {}

    create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const actorUserId = req.user?.id;
            if (!actorUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const reqData = { ...req.params, ...req.query, ...req.body } as TUserFarmMetaCreatePayload;
            const created = await this.userFarmMetaService.createMeta(reqData, actorUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.CREATED, USER_FARM_META_SUCCESS_MESSAGES.CREATED, created);
        } catch (error) {
            next(error);
        }
    };

    getAll = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TUserFarmMetaFilterReqData;

            if (!isAdminUser(req)) {
                reqData.ownerUserId = req.user?.id;
            }

            const { filter, options } = this.userFarmMetaService.getFilter(reqData);
            const records = await this.userFarmMetaService.findAll(filter, options);
            sendSuccessResponse(res, HTTP_STATUS.OK, USER_FARM_META_SUCCESS_MESSAGES.FETCHED, records);
        } catch (error) {
            next(error);
        }
    };

    getAllWithPagination = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TUserFarmMetaFilterReqData;

            if (!isAdminUser(req)) {
                reqData.ownerUserId = req.user?.id;
            }

            const { filter, options } = this.userFarmMetaService.getFilter(reqData);
            const paginatedResult = await this.userFarmMetaService.findAllWithPagination(filter, options);
            sendSuccessResponse(res, HTTP_STATUS.OK, USER_FARM_META_SUCCESS_MESSAGES.FETCHED, paginatedResult);
        } catch (error) {
            next(error);
        }
    };

    getByUserAndFarm = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const requesterUserId = req.user?.id;
            if (!requesterUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const reqData = { ...req.params, ...req.query, ...req.body } as TUserFarmMetaContextQuery;
            const result = await this.userFarmMetaService.getByUserAndFarm(reqData, requesterUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, USER_FARM_META_SUCCESS_MESSAGES.CONTEXT_FETCHED, result);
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
            const record = await this.userFarmMetaService.getMetaById(reqData.id, requesterUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, USER_FARM_META_SUCCESS_MESSAGES.FETCHED_SINGLE, record);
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

            const reqData = { ...req.params, ...req.query, ...req.body } as TUserFarmMetaUpdatePayload & { id: string };
            const { id, ...updateData } = reqData;

            const updated = await this.userFarmMetaService.updateMeta(id, updateData, requesterUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, USER_FARM_META_SUCCESS_MESSAGES.UPDATED, updated);
        } catch (error) {
            next(error);
        }
    };

    statusUpdate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const requesterUserId = req.user?.id;
            if (!requesterUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const reqData = { ...req.params, ...req.query, ...req.body } as TUserFarmMetaStatusUpdatePayload;
            const updated = await this.userFarmMetaService.updateMetaStatus(reqData, requesterUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, USER_FARM_META_SUCCESS_MESSAGES.STATUS_UPDATED, updated);
        } catch (error) {
            next(error);
        }
    };

    transfer = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const actorUserId = req.user?.id;
            if (!actorUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const reqData = { ...req.params, ...req.query, ...req.body } as TUserFarmMetaTransferPayload;
            const result = await this.userFarmMetaService.transferMetaToFarmYear(reqData, actorUserId, actorUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.CREATED, USER_FARM_META_SUCCESS_MESSAGES.TRANSFERRED, result);
        } catch (error) {
            next(error);
        }
    };

    carryForwardYear = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const actorUserId = req.user?.id;
            if (!actorUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const reqData = { ...req.params, ...req.query, ...req.body } as TUserFarmMetaCarryForwardPayload;
            const result = await this.userFarmMetaService.carryForwardYear(reqData, actorUserId, actorUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, USER_FARM_META_SUCCESS_MESSAGES.CARRIED_FORWARD, result);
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
            const result = await this.userFarmMetaService.softDeleteMeta(reqData.id, requesterUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, USER_FARM_META_SUCCESS_MESSAGES.DELETED, result);
        } catch (error) {
            next(error);
        }
    };
}
