import type { NextFunction, Request, Response } from "express";
import { autoInjectable, delay, inject } from "tsyringe";
import { HTTP_STATUS } from "../constants/app";
import { CROP_ERROR_MESSAGES, ERROR_MESSAGES } from "../constants/errorMessages";
import { CROP_SUCCESS_MESSAGES } from "../constants/successMessages";
import { ApiError } from "../helpers/apiError";
import { isAdminUser, normalizeOptionalString, sendSuccessResponse } from "../helpers/utils";
import { CropService } from "../services/Concrete/cropService";
import { FarmService } from "../services/Concrete/farmService";
import { FarmYearService } from "../services/Concrete/farmYearService";
import type { ICropService, TCropFilterReqData } from "../services/Contracts/ICropService";
import type { IFarmService } from "../services/Contracts/IFarmService";
import type { IFarmYearService } from "../services/Contracts/IFarmYearService";
import type { TCropCreationAttributes, TCropUpdateAttributes } from "../types";

@autoInjectable()
export class CropController {
    constructor(
        @inject(delay(() => CropService))
        private cropService: ICropService,
        @inject(delay(() => FarmService))
        private farmService: IFarmService,
        @inject(delay(() => FarmYearService))
        private farmYearService: IFarmYearService,
    ) {}

    create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TCropCreationAttributes;
            const targetUserId = isAdminUser(req) && reqData.userId ? reqData.userId : req.user?.id;

            if (!targetUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const farm = await this.farmService.findByPk(reqData.farmId);
            if (!farm || farm.userId !== targetUserId) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, CROP_ERROR_MESSAGES.INVALID_FARM);
            }

            const farmYear = await this.farmYearService.findByPk(reqData.farmYearId);
            if (!farmYear || farmYear.userId !== targetUserId) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, CROP_ERROR_MESSAGES.INVALID_FARM_YEAR);
            }

            const createPayload: TCropCreationAttributes = {
                ...reqData,
                userId: targetUserId,
                variety: normalizeOptionalString(reqData.variety) ?? null,
                notes: normalizeOptionalString(reqData.notes) ?? null,
                areaValue: reqData.areaValue ?? farm.areaValue,
                areaUnit: reqData.areaUnit ?? farm.areaUnit,
            };

            const created = await this.cropService.create(createPayload, {
                userId: req.user?.id,
            });
            sendSuccessResponse(res, HTTP_STATUS.CREATED, CROP_SUCCESS_MESSAGES.CREATED, created);
        } catch (error) {
            next(error);
        }
    };

    getAll = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TCropFilterReqData;

            if (!isAdminUser(req)) {
                reqData.userId = req.user?.id;
            }

            const { where, options } = this.cropService.getFilter(reqData);
            const records = await this.cropService.findAll(where, options);
            sendSuccessResponse(res, HTTP_STATUS.OK, CROP_SUCCESS_MESSAGES.FETCHED, records);
        } catch (error) {
            next(error);
        }
    };

    getAllWithPagination = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TCropFilterReqData;

            if (!isAdminUser(req)) {
                reqData.userId = req.user?.id;
            }

            const { where, options } = this.cropService.getFilter(reqData);
            const paginatedResult = await this.cropService.findAllWithPagination(where, options);
            sendSuccessResponse(res, HTTP_STATUS.OK, CROP_SUCCESS_MESSAGES.FETCHED, paginatedResult);
        } catch (error) {
            next(error);
        }
    };

    getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as { id: string; includeDetails?: boolean };
            const includeDetails = reqData.includeDetails !== false;
            const record = await this.cropService.findByPk(reqData.id, includeDetails ? { include: this.cropService.addDocsDetails() } : {});

            if (!record) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, CROP_ERROR_MESSAGES.NOT_FOUND);
            }

            if (!isAdminUser(req) && record.userId !== req.user?.id) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, CROP_ERROR_MESSAGES.FORBIDDEN);
            }

            sendSuccessResponse(res, HTTP_STATUS.OK, CROP_SUCCESS_MESSAGES.FETCHED_SINGLE, record);
        } catch (error) {
            next(error);
        }
    };

    update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TCropUpdateAttributes & { id: string };
            const { id, ...rawUpdateData } = reqData;

            const existingRecord = await this.cropService.findByPk(id);
            if (!existingRecord) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, CROP_ERROR_MESSAGES.NOT_FOUND);
            }

            if (!isAdminUser(req) && existingRecord.userId !== req.user?.id) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, CROP_ERROR_MESSAGES.FORBIDDEN);
            }

            const updateData: TCropUpdateAttributes = { ...rawUpdateData };

            if (updateData.farmId) {
                const farm = await this.farmService.findByPk(updateData.farmId);
                if (!farm || farm.userId !== existingRecord.userId) {
                    throw new ApiError(HTTP_STATUS.BAD_REQUEST, CROP_ERROR_MESSAGES.INVALID_FARM);
                }
            }

            if (updateData.farmYearId) {
                const farmYear = await this.farmYearService.findByPk(updateData.farmYearId);
                if (!farmYear || farmYear.userId !== existingRecord.userId) {
                    throw new ApiError(HTTP_STATUS.BAD_REQUEST, CROP_ERROR_MESSAGES.INVALID_FARM_YEAR);
                }
            }

            if (updateData.variety !== undefined) {
                updateData.variety = normalizeOptionalString(updateData.variety) ?? null;
            }
            if (updateData.notes !== undefined) {
                updateData.notes = normalizeOptionalString(updateData.notes) ?? null;
            }

            const [, affectedRows] = await this.cropService.update({ id }, updateData, {
                userId: req.user?.id,
            });

            sendSuccessResponse(res, HTTP_STATUS.OK, CROP_SUCCESS_MESSAGES.UPDATED, affectedRows?.[0] ?? null);
        } catch (error) {
            next(error);
        }
    };

    delete = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as { id: string };
            const existingRecord = await this.cropService.findByPk(reqData.id);

            if (!existingRecord) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, CROP_ERROR_MESSAGES.NOT_FOUND);
            }

            if (!isAdminUser(req) && existingRecord.userId !== req.user?.id) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, CROP_ERROR_MESSAGES.FORBIDDEN);
            }

            const deletedCount = await this.cropService.delete(
                { id: reqData.id },
                {
                    userId: req.user?.id,
                },
            );

            sendSuccessResponse(res, HTTP_STATUS.OK, CROP_SUCCESS_MESSAGES.DELETED, { deletedCount });
        } catch (error) {
            next(error);
        }
    };
}
