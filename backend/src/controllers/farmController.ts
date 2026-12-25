import type { NextFunction, Request, Response } from "express";
import { Op } from "sequelize";
import { autoInjectable, delay, inject } from "tsyringe";
import { HTTP_STATUS } from "../constants/app";
import { ERROR_MESSAGES, FARM_ERROR_MESSAGES } from "../constants/errorMessages";
import { FARM_SUCCESS_MESSAGES } from "../constants/successMessages";
import { ApiError } from "../helpers/apiError";
import { isAdminUser, normalizeOptionalString, sendSuccessResponse } from "../helpers/utils";
import type { IFarmAttributes } from "../interfaces";
import { UserFarmMetaModel } from "../models/mongodb/userFarmMetaModel";
import { Crop } from "../models/psql/cropModel";
import { ExpenseAllocation } from "../models/psql/expenseAllocationModel";
import { Expense } from "../models/psql/expenseModel";
import { FarmYear } from "../models/psql/farmYearModel";
import { IncomeAllocation } from "../models/psql/incomeAllocationModel";
import { Income } from "../models/psql/incomeModel";
import { LabourEntry } from "../models/psql/labourEntryModel";
import { PartnerSettlement } from "../models/psql/settlementModel";
import { FarmService } from "../services/Concrete/farmService";
import { LocationService } from "../services/Concrete/locationService";
import type { IFarmService } from "../services/Contracts/IFarmService";
import type { ILocationService } from "../services/Contracts/ILocationService";
import type { TFarmCreationAttributes, TFarmUpdateAttributes, TFilterReqData } from "../types";

@autoInjectable()
export class FarmController {
    constructor(
        @inject(delay(() => FarmService))
        private farmService: IFarmService,
        @inject(delay(() => LocationService))
        private locationService: ILocationService,
    ) {}

    create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TFarmCreationAttributes;
            const targetUserId = isAdminUser(req) && reqData.userId ? reqData.userId : req.user?.id;

            if (!targetUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const existingFarm = await this.farmService.findOne({
                userId: targetUserId,
                name: reqData.name,
            });
            if (existingFarm) {
                throw new ApiError(HTTP_STATUS.CONFLICT, FARM_ERROR_MESSAGES.ALREADY_EXISTS);
            }

            const cleanPincode = normalizeOptionalString(reqData.pincode) ?? null;
            const resolvedAddress = await this.locationService.resolveAddressFromPincode(cleanPincode, {
                state: normalizeOptionalString(reqData.state),
                district: normalizeOptionalString(reqData.district),
                taluka: normalizeOptionalString(reqData.taluka),
                village: normalizeOptionalString(reqData.village),
            });

            const createPayload: TFarmCreationAttributes = {
                ...reqData,
                userId: targetUserId,
                pincode: cleanPincode,
                ...resolvedAddress,
                surveyNo: normalizeOptionalString(reqData.surveyNo) ?? null,
                khataNo: normalizeOptionalString(reqData.khataNo) ?? null,
                notes: normalizeOptionalString(reqData.notes) ?? null,
            };

            const created = await this.farmService.create(createPayload, {
                userId: req.user?.id,
            });
            sendSuccessResponse(res, HTTP_STATUS.CREATED, FARM_SUCCESS_MESSAGES.CREATED, created);
        } catch (error) {
            next(error);
        }
    };

    getAll = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TFilterReqData<IFarmAttributes> & { excludeClosedForFarmYearId?: string };

            if (!isAdminUser(req)) {
                reqData.userId = req.user?.id;
            }

            const { excludeClosedForFarmYearId, ...filterData } = reqData;
            const { where, options } = this.farmService.getFilter(filterData);
            let records = await this.farmService.findAll(where, options);
            if (excludeClosedForFarmYearId) {
                records = records.filter((farm) => !Array.isArray(farm.closedFarmYearIds) || !farm.closedFarmYearIds.includes(excludeClosedForFarmYearId));
            }
            sendSuccessResponse(res, HTTP_STATUS.OK, FARM_SUCCESS_MESSAGES.FETCHED, records);
        } catch (error) {
            next(error);
        }
    };

    getAllWithPagination = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TFilterReqData<IFarmAttributes>;

            if (!isAdminUser(req)) {
                reqData.userId = req.user?.id;
            }

            const { where, options } = this.farmService.getFilter(reqData);
            const paginatedResult = await this.farmService.findAllWithPagination(where, options);
            sendSuccessResponse(res, HTTP_STATUS.OK, FARM_SUCCESS_MESSAGES.FETCHED, paginatedResult);
        } catch (error) {
            next(error);
        }
    };

    getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as { id: string };
            const record = await this.farmService.findByPk(reqData.id);

            if (!record) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, FARM_ERROR_MESSAGES.NOT_FOUND);
            }

            if (!isAdminUser(req) && record.userId !== req.user?.id) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, FARM_ERROR_MESSAGES.FORBIDDEN);
            }

            sendSuccessResponse(res, HTTP_STATUS.OK, FARM_SUCCESS_MESSAGES.FETCHED_SINGLE, record);
        } catch (error) {
            next(error);
        }
    };

    update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TFarmUpdateAttributes & { id: string };
            const { id, ...rawUpdateData } = reqData;

            const existingRecord = await this.farmService.findByPk(id);
            if (!existingRecord) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, FARM_ERROR_MESSAGES.NOT_FOUND);
            }

            if (!isAdminUser(req) && existingRecord.userId !== req.user?.id) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, FARM_ERROR_MESSAGES.FORBIDDEN);
            }

            const updateData: TFarmUpdateAttributes = { ...rawUpdateData };

            if (updateData.name) {
                const duplicateFarm = await this.farmService.findOne({
                    userId: existingRecord.userId,
                    name: updateData.name,
                    id: { [Op.ne]: id },
                });
                if (duplicateFarm) {
                    throw new ApiError(HTTP_STATUS.CONFLICT, FARM_ERROR_MESSAGES.ALREADY_EXISTS);
                }
            }

            const optionalStringFields: Array<keyof Pick<TFarmUpdateAttributes, "pincode" | "state" | "district" | "taluka" | "village" | "surveyNo" | "khataNo" | "notes">> = [
                "pincode",
                "state",
                "district",
                "taluka",
                "village",
                "surveyNo",
                "khataNo",
                "notes",
            ];
            for (const field of optionalStringFields) {
                if (updateData[field] !== undefined) {
                    updateData[field] = normalizeOptionalString(updateData[field]) ?? null;
                }
            }

            if (updateData.pincode) {
                const resolvedAddress = await this.locationService.resolveAddressFromPincode(updateData.pincode, {
                    state: updateData.state,
                    district: updateData.district,
                    taluka: updateData.taluka,
                    village: updateData.village,
                });
                Object.assign(updateData, resolvedAddress);
            }

            const [, affectedRows] = await this.farmService.update({ id }, updateData, {
                userId: req.user?.id,
            });

            sendSuccessResponse(res, HTTP_STATUS.OK, FARM_SUCCESS_MESSAGES.UPDATED, affectedRows?.[0] ?? null);
        } catch (error) {
            next(error);
        }
    };

    updateYearStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { id, farmYearId, isClosed } = { ...req.params, ...req.query, ...req.body } as {
                id: string;
                farmYearId: string;
                isClosed: boolean;
            };

            const existingRecord = await this.farmService.findByPk(id);
            if (!existingRecord) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, FARM_ERROR_MESSAGES.NOT_FOUND);
            }

            if (!isAdminUser(req) && existingRecord.userId !== req.user?.id) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, FARM_ERROR_MESSAGES.FORBIDDEN);
            }

            const farmYear = await FarmYear.findByPk(farmYearId);
            if (!farmYear || farmYear.userId !== existingRecord.userId) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, FARM_ERROR_MESSAGES.INVALID_FARM_YEAR);
            }

            const currentClosed = Array.isArray(existingRecord.closedFarmYearIds) ? existingRecord.closedFarmYearIds : [];
            const nextClosed = isClosed ? Array.from(new Set([...currentClosed, farmYear.id])) : currentClosed.filter((yId) => yId !== farmYear.id);

            const [, affectedRows] = await this.farmService.update({ id }, { closedFarmYearIds: nextClosed }, { userId: req.user?.id });

            sendSuccessResponse(res, HTTP_STATUS.OK, FARM_SUCCESS_MESSAGES.YEAR_STATUS_UPDATED, affectedRows?.[0] ?? null);
        } catch (error) {
            next(error);
        }
    };

    delete = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as { id: string };
            const existingRecord = await this.farmService.findByPk(reqData.id);

            if (!existingRecord) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, FARM_ERROR_MESSAGES.NOT_FOUND);
            }

            if (!isAdminUser(req) && existingRecord.userId !== req.user?.id) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, FARM_ERROR_MESSAGES.FORBIDDEN);
            }

            const [cropRef, expenseRef, expenseAllocRef, incomeRef, incomeAllocRef, labourRef, settlementRef, metaRef] = await Promise.all([
                Crop.findOne({ where: { farmId: reqData.id }, attributes: ["id"] }),
                Expense.findOne({ where: { farmId: reqData.id }, attributes: ["id"] }),
                ExpenseAllocation.findOne({ where: { farmId: reqData.id }, attributes: ["id"] }),
                Income.findOne({ where: { farmId: reqData.id }, attributes: ["id"] }),
                IncomeAllocation.findOne({ where: { farmId: reqData.id }, attributes: ["id"] }),
                LabourEntry.findOne({ where: { farmId: reqData.id }, attributes: ["id"] }),
                PartnerSettlement.findOne({ where: { farmId: reqData.id }, attributes: ["id"] }),
                UserFarmMetaModel.findOne({ farmId: reqData.id }).select("_id").lean(),
            ]);

            if (cropRef || expenseRef || expenseAllocRef || incomeRef || incomeAllocRef || labourRef || settlementRef || metaRef) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, FARM_ERROR_MESSAGES.HAS_LINKED_RECORDS);
            }

            const deletedCount = await this.farmService.delete(
                { id: reqData.id },
                {
                    userId: req.user?.id,
                },
            );

            sendSuccessResponse(res, HTTP_STATUS.OK, FARM_SUCCESS_MESSAGES.DELETED, { deletedCount });
        } catch (error) {
            next(error);
        }
    };
}
