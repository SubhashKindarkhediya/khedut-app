import type { NextFunction, Request, Response } from "express";
import { autoInjectable, delay, inject } from "tsyringe";
import { HTTP_STATUS, META_APPROVAL_STATUS, type SEASON_TYPE } from "../constants/app";
import { CROP_ERROR_MESSAGES, ERROR_MESSAGES } from "../constants/errorMessages";
import { CROP_SUCCESS_MESSAGES } from "../constants/successMessages";
import { ApiError } from "../helpers/apiError";
import { isAdminUser, normalizeOptionalString, sendSuccessResponse } from "../helpers/utils";
import { UserFarmMetaModel } from "../models/mongodb/userFarmMetaModel";
import { Crop } from "../models/psql/cropModel";
import { ExpenseAllocation } from "../models/psql/expenseAllocationModel";
import { IncomeAllocation } from "../models/psql/incomeAllocationModel";
import { PartnerSettlement } from "../models/psql/settlementModel";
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

            const rawSeasons = Array.isArray(reqData.seasons) && reqData.seasons.length > 0 ? reqData.seasons : reqData.seasonType ? [reqData.seasonType] : [];
            const normalizedSeasons = Array.from(new Set(rawSeasons)) as SEASON_TYPE[];
            if (normalizedSeasons.length === 0) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, CROP_ERROR_MESSAGES.SEASON_REQUIRED);
            }

            const cleanParentCropId = normalizeOptionalString(reqData.parentCropId) ?? null;
            if (cleanParentCropId) {
                const parentCrop = await this.cropService.findByPk(cleanParentCropId);
                if (!parentCrop || parentCrop.userId !== targetUserId || parentCrop.farmId !== farm.id || parentCrop.farmYearId !== farmYear.id) {
                    throw new ApiError(HTTP_STATUS.BAD_REQUEST, CROP_ERROR_MESSAGES.INVALID_PARENT_CROP);
                }
            }

            const createPayload: TCropCreationAttributes = {
                ...reqData,
                userId: targetUserId,
                seasonType: reqData.seasonType ?? normalizedSeasons[0],
                seasons: normalizedSeasons,
                isIntercrop: Boolean(reqData.isIntercrop) || Boolean(cleanParentCropId),
                parentCropId: cleanParentCropId,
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

            const effectiveFarmId = updateData.farmId ?? existingRecord.farmId;
            const effectiveFarmYearId = updateData.farmYearId ?? existingRecord.farmYearId;

            if (Array.isArray(updateData.seasons) && updateData.seasons.length > 0) {
                const normalizedSeasons = Array.from(new Set(updateData.seasons)) as SEASON_TYPE[];
                updateData.seasons = normalizedSeasons;
                updateData.seasonType = updateData.seasonType ?? normalizedSeasons[0];
            } else if (updateData.seasonType && !updateData.seasons) {
                updateData.seasons = [updateData.seasonType];
            }

            if (updateData.parentCropId !== undefined) {
                const cleanParentCropId = normalizeOptionalString(updateData.parentCropId) ?? null;
                if (cleanParentCropId) {
                    if (cleanParentCropId === id) {
                        throw new ApiError(HTTP_STATUS.BAD_REQUEST, CROP_ERROR_MESSAGES.INVALID_PARENT_CROP);
                    }
                    const parentCrop = await this.cropService.findByPk(cleanParentCropId);
                    if (!parentCrop || parentCrop.userId !== existingRecord.userId || parentCrop.farmId !== effectiveFarmId || parentCrop.farmYearId !== effectiveFarmYearId) {
                        throw new ApiError(HTTP_STATUS.BAD_REQUEST, CROP_ERROR_MESSAGES.INVALID_PARENT_CROP);
                    }
                    updateData.isIntercrop = true;
                }
                updateData.parentCropId = cleanParentCropId;
            }
            if (updateData.isIntercrop === false && updateData.parentCropId === undefined) {
                updateData.parentCropId = null;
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

            const [expAllocRef, incAllocRef, settlementRef, childCropRef, metaRef] = await Promise.all([
                ExpenseAllocation.findOne({ where: { cropId: reqData.id }, attributes: ["id"] }),
                IncomeAllocation.findOne({ where: { cropId: reqData.id }, attributes: ["id"] }),
                PartnerSettlement.findOne({ where: { cropId: reqData.id }, attributes: ["id"] }),
                Crop.findOne({ where: { parentCropId: reqData.id }, attributes: ["id"] }),
                UserFarmMetaModel.findOne({
                    cropIds: reqData.id,
                    status: { $in: [META_APPROVAL_STATUS.PENDING, META_APPROVAL_STATUS.ACCEPTED] },
                })
                    .select("_id")
                    .lean(),
            ]);

            if (expAllocRef || incAllocRef || settlementRef || childCropRef || metaRef) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, CROP_ERROR_MESSAGES.HAS_LINKED_RECORDS);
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
