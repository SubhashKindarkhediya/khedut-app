import type { NextFunction, Request, Response } from "express";
import { Op } from "sequelize";
import { autoInjectable, delay, inject } from "tsyringe";
import { HTTP_STATUS } from "../constants/app";
import { CONTACT_ERROR_MESSAGES, ERROR_MESSAGES } from "../constants/errorMessages";
import { CONTACT_SUCCESS_MESSAGES } from "../constants/successMessages";
import { ApiError } from "../helpers/apiError";
import { isAdminUser, normalizeOptionalString, sendSuccessResponse } from "../helpers/utils";
import type { IContactAttributes } from "../interfaces";
import { UserFarmMetaModel } from "../models/mongodb/userFarmMetaModel";
import { Expense } from "../models/psql/expenseModel";
import { Income } from "../models/psql/incomeModel";
import { LabourEntry } from "../models/psql/labourEntryModel";
import { Payment } from "../models/psql/paymentModel";
import { PartnerSettlement } from "../models/psql/settlementModel";
import { ContactService } from "../services/Concrete/contactService";
import type { IContactService } from "../services/Contracts/IContactService";
import type { TContactCreationAttributes, TContactUpdateAttributes, TFilterReqData } from "../types";

@autoInjectable()
export class ContactController {
    constructor(
        @inject(delay(() => ContactService))
        private contactService: IContactService,
    ) {}

    create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TContactCreationAttributes;
            const targetUserId = isAdminUser(req) && reqData.userId ? reqData.userId : req.user?.id;

            if (!targetUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const cleanPhone = normalizeOptionalString(reqData.phone) ?? null;
            if (cleanPhone) {
                const duplicateContact = await this.contactService.findOne({
                    userId: targetUserId,
                    phone: cleanPhone,
                });
                if (duplicateContact) {
                    throw new ApiError(HTTP_STATUS.CONFLICT, CONTACT_ERROR_MESSAGES.ALREADY_EXISTS);
                }
            }

            if (reqData.isSelf === true) {
                const existingSelf = await this.contactService.findOne({
                    userId: targetUserId,
                    isSelf: true,
                });
                if (existingSelf) {
                    throw new ApiError(HTTP_STATUS.CONFLICT, CONTACT_ERROR_MESSAGES.SELF_CONTACT_ALREADY_EXISTS);
                }
            }

            const createPayload: TContactCreationAttributes = {
                ...reqData,
                userId: targetUserId,
                phone: cleanPhone,
                village: normalizeOptionalString(reqData.village) ?? null,
                notes: normalizeOptionalString(reqData.notes) ?? null,
                linkedUserId: normalizeOptionalString(reqData.linkedUserId) ?? null,
            };

            const created = await this.contactService.create(createPayload, {
                userId: req.user?.id,
            });
            sendSuccessResponse(res, HTTP_STATUS.CREATED, CONTACT_SUCCESS_MESSAGES.CREATED, created);
        } catch (error) {
            next(error);
        }
    };

    getAll = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TFilterReqData<IContactAttributes>;

            if (!isAdminUser(req)) {
                reqData.userId = req.user?.id;
                if (reqData.isSelf === undefined) {
                    reqData.isSelf = false;
                }
            }

            const { where, options } = this.contactService.getFilter(reqData);
            const records = await this.contactService.findAll(where, options);
            sendSuccessResponse(res, HTTP_STATUS.OK, CONTACT_SUCCESS_MESSAGES.FETCHED, records);
        } catch (error) {
            next(error);
        }
    };

    getAllWithPagination = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TFilterReqData<IContactAttributes>;

            if (!isAdminUser(req)) {
                reqData.userId = req.user?.id;
                if (reqData.isSelf === undefined) {
                    reqData.isSelf = false;
                }
            }

            const { where, options } = this.contactService.getFilter(reqData);
            const paginatedResult = await this.contactService.findAllWithPagination(where, options);
            sendSuccessResponse(res, HTTP_STATUS.OK, CONTACT_SUCCESS_MESSAGES.FETCHED, paginatedResult);
        } catch (error) {
            next(error);
        }
    };

    getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as { id: string };
            const record = await this.contactService.findByPk(reqData.id);

            if (!record) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, CONTACT_ERROR_MESSAGES.NOT_FOUND);
            }

            if (!isAdminUser(req) && record.userId !== req.user?.id) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, CONTACT_ERROR_MESSAGES.FORBIDDEN);
            }

            sendSuccessResponse(res, HTTP_STATUS.OK, CONTACT_SUCCESS_MESSAGES.FETCHED_SINGLE, record);
        } catch (error) {
            next(error);
        }
    };

    update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TContactUpdateAttributes & { id: string };
            const { id, ...rawUpdateData } = reqData;

            const existingRecord = await this.contactService.findByPk(id);
            if (!existingRecord) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, CONTACT_ERROR_MESSAGES.NOT_FOUND);
            }

            if (!isAdminUser(req) && existingRecord.userId !== req.user?.id) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, CONTACT_ERROR_MESSAGES.FORBIDDEN);
            }

            const updateData: TContactUpdateAttributes = { ...rawUpdateData };

            if (updateData.phone !== undefined) {
                updateData.phone = normalizeOptionalString(updateData.phone) ?? null;
                if (updateData.phone) {
                    const duplicateContact = await this.contactService.findOne({
                        userId: existingRecord.userId,
                        phone: updateData.phone,
                        id: { [Op.ne]: id },
                    });
                    if (duplicateContact) {
                        throw new ApiError(HTTP_STATUS.CONFLICT, CONTACT_ERROR_MESSAGES.ALREADY_EXISTS);
                    }
                }
            }

            if (updateData.village !== undefined) {
                updateData.village = normalizeOptionalString(updateData.village) ?? null;
            }
            if (updateData.notes !== undefined) {
                updateData.notes = normalizeOptionalString(updateData.notes) ?? null;
            }
            if (updateData.linkedUserId !== undefined) {
                updateData.linkedUserId = normalizeOptionalString(updateData.linkedUserId) ?? null;
            }

            const [, affectedRows] = await this.contactService.update({ id }, updateData, {
                userId: req.user?.id,
            });

            sendSuccessResponse(res, HTTP_STATUS.OK, CONTACT_SUCCESS_MESSAGES.UPDATED, affectedRows?.[0] ?? null);
        } catch (error) {
            next(error);
        }
    };

    delete = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as { id: string };
            const existingRecord = await this.contactService.findByPk(reqData.id);

            if (!existingRecord) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, CONTACT_ERROR_MESSAGES.NOT_FOUND);
            }

            if (!isAdminUser(req) && existingRecord.userId !== req.user?.id) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, CONTACT_ERROR_MESSAGES.FORBIDDEN);
            }

            if (existingRecord.isSelf) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, CONTACT_ERROR_MESSAGES.CANNOT_DELETE_SELF);
            }

            const [expenseRef, incomeRef, labourRef, paymentRef, settlementRef, metaRef] = await Promise.all([
                Expense.findOne({ where: { contactId: reqData.id }, attributes: ["id"] }),
                Income.findOne({ where: { contactId: reqData.id }, attributes: ["id"] }),
                LabourEntry.findOne({ where: { contactId: reqData.id }, attributes: ["id"] }),
                Payment.findOne({
                    where: {
                        [Op.or]: [{ counterpartyContactId: reqData.id }, { partnerContactId: reqData.id }],
                    },
                    attributes: ["id"],
                }),
                PartnerSettlement.findOne({
                    where: {
                        [Op.or]: [{ fromContactId: reqData.id }, { toContactId: reqData.id }],
                    },
                    attributes: ["id"],
                }),
                UserFarmMetaModel.findOne({ contactId: reqData.id }).select("_id").lean(),
            ]);

            if (expenseRef || incomeRef || labourRef || paymentRef || settlementRef || metaRef) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, CONTACT_ERROR_MESSAGES.HAS_LINKED_RECORDS);
            }

            const deletedCount = await this.contactService.delete(
                { id: reqData.id },
                {
                    userId: req.user?.id,
                },
            );

            sendSuccessResponse(res, HTTP_STATUS.OK, CONTACT_SUCCESS_MESSAGES.DELETED, { deletedCount });
        } catch (error) {
            next(error);
        }
    };
}
