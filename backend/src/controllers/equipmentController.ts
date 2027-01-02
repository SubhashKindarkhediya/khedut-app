import type { NextFunction, Request, Response } from "express";
import { Op } from "sequelize";
import { autoInjectable, delay, inject } from "tsyringe";
import { HTTP_STATUS } from "../constants/app";
import { EQUIPMENT_ERROR_MESSAGES, ERROR_MESSAGES } from "../constants/errorMessages";
import { EQUIPMENT_SUCCESS_MESSAGES } from "../constants/successMessages";
import { ApiError } from "../helpers/apiError";
import { isAdminUser, normalizeOptionalString, sendSuccessResponse } from "../helpers/utils";
import type { IEquipmentAttributes } from "../interfaces";
import { UserEquipmentMetaModel } from "../models/mongodb/userEquipmentMetaModel";
import { EquipmentExpense } from "../models/psql/equipmentExpenseModel";
import { EquipmentRental } from "../models/psql/equipmentRentalModel";
import { EquipmentService } from "../services/Concrete/equipmentService";
import type { IEquipmentService } from "../services/Contracts/IEquipmentService";
import type { TEquipmentCreationAttributes, TEquipmentUpdateAttributes, TFilterReqData } from "../types";

@autoInjectable()
export class EquipmentController {
    constructor(
        @inject(delay(() => EquipmentService))
        private equipmentService: IEquipmentService,
    ) {}

    create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TEquipmentCreationAttributes;
            const targetUserId = isAdminUser(req) && reqData.userId ? reqData.userId : req.user?.id;

            if (!targetUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const existingEquipment = await this.equipmentService.findOne({
                userId: targetUserId,
                name: reqData.name,
            });
            if (existingEquipment) {
                throw new ApiError(HTTP_STATUS.CONFLICT, EQUIPMENT_ERROR_MESSAGES.ALREADY_EXISTS);
            }

            const createPayload: TEquipmentCreationAttributes = {
                ...reqData,
                userId: targetUserId,
                brandModel: normalizeOptionalString(reqData.brandModel) ?? null,
                notes: normalizeOptionalString(reqData.notes) ?? null,
            };

            const created = await this.equipmentService.create(createPayload, {
                userId: req.user?.id,
            });
            sendSuccessResponse(res, HTTP_STATUS.CREATED, EQUIPMENT_SUCCESS_MESSAGES.CREATED, created);
        } catch (error) {
            next(error);
        }
    };

    getAll = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TFilterReqData<IEquipmentAttributes>;

            if (!isAdminUser(req)) {
                reqData.userId = req.user?.id;
            }

            const { where, options } = this.equipmentService.getFilter(reqData);
            const records = await this.equipmentService.findAll(where, options);
            sendSuccessResponse(res, HTTP_STATUS.OK, EQUIPMENT_SUCCESS_MESSAGES.FETCHED, records);
        } catch (error) {
            next(error);
        }
    };

    getAllWithPagination = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TFilterReqData<IEquipmentAttributes>;

            if (!isAdminUser(req)) {
                reqData.userId = req.user?.id;
            }

            const { where, options } = this.equipmentService.getFilter(reqData);
            const paginatedResult = await this.equipmentService.findAllWithPagination(where, options);
            sendSuccessResponse(res, HTTP_STATUS.OK, EQUIPMENT_SUCCESS_MESSAGES.FETCHED, paginatedResult);
        } catch (error) {
            next(error);
        }
    };

    getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as { id: string };
            const record = await this.equipmentService.findByPk(reqData.id);

            if (!record) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, EQUIPMENT_ERROR_MESSAGES.NOT_FOUND);
            }

            if (!isAdminUser(req) && record.userId !== req.user?.id) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, EQUIPMENT_ERROR_MESSAGES.FORBIDDEN);
            }

            sendSuccessResponse(res, HTTP_STATUS.OK, EQUIPMENT_SUCCESS_MESSAGES.FETCHED_SINGLE, record);
        } catch (error) {
            next(error);
        }
    };

    update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TEquipmentUpdateAttributes & { id: string };
            const { id, ...rawUpdateData } = reqData;

            const existingRecord = await this.equipmentService.findByPk(id);
            if (!existingRecord) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, EQUIPMENT_ERROR_MESSAGES.NOT_FOUND);
            }

            if (!isAdminUser(req) && existingRecord.userId !== req.user?.id) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, EQUIPMENT_ERROR_MESSAGES.FORBIDDEN);
            }

            const updateData: TEquipmentUpdateAttributes = { ...rawUpdateData };

            if (updateData.name) {
                const duplicateEquipment = await this.equipmentService.findOne({
                    userId: existingRecord.userId,
                    name: updateData.name,
                    id: { [Op.ne]: id },
                });
                if (duplicateEquipment) {
                    throw new ApiError(HTTP_STATUS.CONFLICT, EQUIPMENT_ERROR_MESSAGES.ALREADY_EXISTS);
                }
            }

            if (updateData.brandModel !== undefined) {
                updateData.brandModel = normalizeOptionalString(updateData.brandModel) ?? null;
            }
            if (updateData.notes !== undefined) {
                updateData.notes = normalizeOptionalString(updateData.notes) ?? null;
            }

            const [, affectedRows] = await this.equipmentService.update({ id }, updateData, {
                userId: req.user?.id,
            });

            sendSuccessResponse(res, HTTP_STATUS.OK, EQUIPMENT_SUCCESS_MESSAGES.UPDATED, affectedRows?.[0] ?? null);
        } catch (error) {
            next(error);
        }
    };

    delete = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as { id: string };
            const existingRecord = await this.equipmentService.findByPk(reqData.id);

            if (!existingRecord) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, EQUIPMENT_ERROR_MESSAGES.NOT_FOUND);
            }

            if (!isAdminUser(req) && existingRecord.userId !== req.user?.id) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, EQUIPMENT_ERROR_MESSAGES.FORBIDDEN);
            }

            const [metaRef, rentalRef, expenseRef] = await Promise.all([
                UserEquipmentMetaModel.findOne({ equipmentId: reqData.id }).select("_id").lean(),
                EquipmentRental.findOne({
                    where: { [Op.or]: [{ equipmentId: reqData.id }, { attachedEquipmentId: reqData.id }] },
                    attributes: ["id"],
                }),
                EquipmentExpense.findOne({ where: { equipmentId: reqData.id }, attributes: ["id"] }),
            ]);

            if (metaRef || rentalRef || expenseRef) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, EQUIPMENT_ERROR_MESSAGES.HAS_LINKED_RECORDS);
            }

            const deletedCount = await this.equipmentService.delete(
                { id: reqData.id },
                {
                    userId: req.user?.id,
                },
            );

            sendSuccessResponse(res, HTTP_STATUS.OK, EQUIPMENT_SUCCESS_MESSAGES.DELETED, { deletedCount });
        } catch (error) {
            next(error);
        }
    };
}
