import type { NextFunction, Request, Response } from "express";
import { Op } from "sequelize";
import { autoInjectable, delay, inject } from "tsyringe";
import { HTTP_STATUS, USER_TYPE } from "../constants/app";
import { ERROR_MESSAGES, FARM_YEAR_ERROR_MESSAGES } from "../constants/errorMessages";
import { FARM_YEAR_SUCCESS_MESSAGES } from "../constants/successMessages";
import { ApiError } from "../helpers/apiError";
import { sendSuccessResponse } from "../helpers/utils";
import type { IFarmYearAttributes } from "../interfaces";
import { sequelize } from "../models/psql";
import { FarmYearService } from "../services/Concrete/farmYearService";
import type { IFarmYearService } from "../services/Contracts/IFarmYearService";
import type { TFarmYearCreationAttributes, TFarmYearUpdateAttributes, TFilterReqData } from "../types";

const isAdminUser = (req: Request): boolean => {
    return req.user?.userType === USER_TYPE.ADMIN || req.user?.userType === USER_TYPE.SUB_ADMIN;
};

@autoInjectable()
export class FarmYearController {
    constructor(
        @inject(delay(() => FarmYearService))
        private farmYearService: IFarmYearService,
    ) {}

    create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TFarmYearCreationAttributes;
            const targetUserId = isAdminUser(req) && reqData.userId ? reqData.userId : req.user?.id;

            if (!targetUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const existingYear = await this.farmYearService.findOne({
                userId: targetUserId,
                label: reqData.label,
            });

            if (existingYear) {
                throw new ApiError(HTTP_STATUS.CONFLICT, FARM_YEAR_ERROR_MESSAGES.ALREADY_EXISTS);
            }

            const created = await sequelize.transaction(async (transaction) => {
                if (reqData.isCurrent !== false) {
                    await this.farmYearService.update({ userId: targetUserId, isCurrent: true }, { isCurrent: false }, { transaction, userId: req.user?.id });
                }

                return this.farmYearService.create(
                    {
                        ...reqData,
                        userId: targetUserId,
                    },
                    { transaction, userId: req.user?.id },
                );
            });

            sendSuccessResponse(res, HTTP_STATUS.CREATED, FARM_YEAR_SUCCESS_MESSAGES.CREATED, created);
        } catch (error) {
            next(error);
        }
    };

    getAll = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TFilterReqData<IFarmYearAttributes>;

            if (!isAdminUser(req)) {
                reqData.userId = req.user?.id;
            }

            const { where, options } = this.farmYearService.getFilter(reqData);
            const records = await this.farmYearService.findAll(where, options);
            sendSuccessResponse(res, HTTP_STATUS.OK, FARM_YEAR_SUCCESS_MESSAGES.FETCHED, records);
        } catch (error) {
            next(error);
        }
    };

    getAllWithPagination = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TFilterReqData<IFarmYearAttributes>;

            if (!isAdminUser(req)) {
                reqData.userId = req.user?.id;
            }

            const { where, options } = this.farmYearService.getFilter(reqData);
            const paginatedResult = await this.farmYearService.findAllWithPagination(where, options);
            sendSuccessResponse(res, HTTP_STATUS.OK, FARM_YEAR_SUCCESS_MESSAGES.FETCHED, paginatedResult);
        } catch (error) {
            next(error);
        }
    };

    getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as { id: string };
            const record = await this.farmYearService.findByPk(reqData.id);

            if (!record) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, FARM_YEAR_ERROR_MESSAGES.NOT_FOUND);
            }

            if (!isAdminUser(req) && record.userId !== req.user?.id) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, FARM_YEAR_ERROR_MESSAGES.FORBIDDEN);
            }

            sendSuccessResponse(res, HTTP_STATUS.OK, FARM_YEAR_SUCCESS_MESSAGES.FETCHED_SINGLE, record);
        } catch (error) {
            next(error);
        }
    };

    update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TFarmYearUpdateAttributes & { id: string };
            const { id, ...updateData } = reqData;

            const existingRecord = await this.farmYearService.findByPk(id);
            if (!existingRecord) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, FARM_YEAR_ERROR_MESSAGES.NOT_FOUND);
            }

            if (!isAdminUser(req) && existingRecord.userId !== req.user?.id) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, FARM_YEAR_ERROR_MESSAGES.FORBIDDEN);
            }

            if (updateData.label) {
                const duplicateYear = await this.farmYearService.findOne({
                    userId: existingRecord.userId,
                    label: updateData.label,
                    id: { [Op.ne]: id },
                });
                if (duplicateYear) {
                    throw new ApiError(HTTP_STATUS.CONFLICT, FARM_YEAR_ERROR_MESSAGES.ALREADY_EXISTS);
                }
            }

            const updated = await sequelize.transaction(async (transaction) => {
                if (updateData.isCurrent === true) {
                    await this.farmYearService.update({ userId: existingRecord.userId, isCurrent: true, id: { [Op.ne]: id } }, { isCurrent: false }, { transaction, userId: req.user?.id });
                }

                const [, affectedRows] = await this.farmYearService.update({ id }, updateData, {
                    transaction,
                    userId: req.user?.id,
                });

                return affectedRows?.[0] ?? null;
            });

            sendSuccessResponse(res, HTTP_STATUS.OK, FARM_YEAR_SUCCESS_MESSAGES.UPDATED, updated);
        } catch (error) {
            next(error);
        }
    };

    delete = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as { id: string };
            const existingRecord = await this.farmYearService.findByPk(reqData.id);

            if (!existingRecord) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, FARM_YEAR_ERROR_MESSAGES.NOT_FOUND);
            }

            if (!isAdminUser(req) && existingRecord.userId !== req.user?.id) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, FARM_YEAR_ERROR_MESSAGES.FORBIDDEN);
            }

            const deletedCount = await this.farmYearService.delete(
                { id: reqData.id },
                {
                    userId: req.user?.id,
                },
            );

            sendSuccessResponse(res, HTTP_STATUS.OK, FARM_YEAR_SUCCESS_MESSAGES.DELETED, { deletedCount });
        } catch (error) {
            next(error);
        }
    };
}
