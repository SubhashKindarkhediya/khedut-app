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
import { Crop } from "../models/psql/cropModel";
import { Expense } from "../models/psql/expenseModel";
import { Income } from "../models/psql/incomeModel";
import { LabourEntry } from "../models/psql/labourEntryModel";
import { PartnerSettlement } from "../models/psql/settlementModel";
import { User } from "../models/psql/userModel";
import { FarmYearService } from "../services/Concrete/farmYearService";
import type { IFarmYearService } from "../services/Contracts/IFarmYearService";
import type { TFarmYearCreationAttributes, TFarmYearUpdateAttributes, TFilterReqData } from "../types";

const isAdminUser = (req: Request): boolean => {
    return req.user?.userType === USER_TYPE.ADMIN || req.user?.userType === USER_TYPE.SUB_ADMIN;
};

const getFarmYearStartYearFromDate = (dateInput: Date, startMonth = 5): number => {
    const valid = Number.isNaN(dateInput.getTime()) ? new Date() : dateInput;
    const year = valid.getFullYear();
    const month = valid.getMonth() + 1;
    return month >= startMonth ? year : year - 1;
};

const parseFarmYearStartYear = (label?: string | null, startDate?: string | null): number | null => {
    const labelMatch = /^(\d{4})/.exec(String(label || "").trim());
    if (labelMatch) {
        return Number(labelMatch[1]);
    }
    const dateMatch = /^(\d{4})/.exec(String(startDate || "").trim());
    if (dateMatch) {
        return Number(dateMatch[1]);
    }
    return null;
};

const hasPreJoinYearEntries = async (farmYearId: string): Promise<boolean> => {
    const [crop, expense, income, labour, settlement] = await Promise.all([
        Crop.findOne({ where: { farmYearId }, attributes: ["id"] }),
        Expense.findOne({ where: { farmYearId }, attributes: ["id"] }),
        Income.findOne({ where: { farmYearId }, attributes: ["id"] }),
        LabourEntry.findOne({ where: { farmYearId }, attributes: ["id"] }),
        PartnerSettlement.findOne({ where: { farmYearId }, attributes: ["id"] }),
    ]);
    return Boolean(crop || expense || income || labour || settlement);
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
            let records = await this.farmYearService.findAll(where, options);

            const targetUserId = typeof reqData.userId === "string" ? reqData.userId : req.user?.id;
            if (targetUserId && records.length > 0) {
                const owner = await User.findByPk(targetUserId, { attributes: ["id", "createdAt"] });
                const joinStartYear = getFarmYearStartYearFromDate(owner?.createdAt ?? new Date(), 5);
                const realCurrentStartYear = getFarmYearStartYearFromDate(new Date(), 5);

                if (realCurrentStartYear > joinStartYear) {
                    const checked = await Promise.all(
                        records.map(async (row) => {
                            const startYear = parseFarmYearStartYear(row.label, row.startDate);
                            if (startYear === null || startYear >= joinStartYear) {
                                return row;
                            }
                            const hasData = await hasPreJoinYearEntries(row.id);
                            return hasData ? row : null;
                        }),
                    );
                    records = checked.filter((r): r is NonNullable<typeof r> => Boolean(r));
                }
            }

            if (!reqData.sort && !reqData.order) {
                records.sort((a, b) => {
                    const ay = parseFarmYearStartYear(a.label, a.startDate) ?? 0;
                    const by = parseFarmYearStartYear(b.label, b.startDate) ?? 0;
                    return ay - by;
                });
            }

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
