import type { NextFunction, Request, Response } from "express";
import { Op } from "sequelize";
import { autoInjectable, delay, inject } from "tsyringe";
import { HTTP_STATUS, USER_TYPE } from "../constants/app";
import { USER_ERROR_MESSAGES } from "../constants/errorMessages";
import { USER_SUCCESS_MESSAGES } from "../constants/successMessages";
import { ApiError } from "../helpers/apiError";
import { sendSuccessResponse } from "../helpers/utils";
import type { IUserAttributes } from "../interfaces";
import { Contact } from "../models/psql/contactModel";
import { LocationService } from "../services/Concrete/locationService";
import { UserService } from "../services/Concrete/userService";
import type { ILocationService } from "../services/Contracts/ILocationService";
import type { IUserService } from "../services/Contracts/IUserService";
import type { TFilterReqData, TUserCreationAttributes, TUserUpdateAttributes } from "../types";

@autoInjectable()
export class UserController {
    constructor(
        @inject(delay(() => UserService))
        private userService: IUserService,
        @inject(delay(() => LocationService))
        private locationService: ILocationService,
    ) {}

    private isAdminUser(req: Request): boolean {
        return req.user?.userType === USER_TYPE.ADMIN || req.user?.userType === USER_TYPE.SUB_ADMIN;
    }

    create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            if (!this.isAdminUser(req)) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, USER_ERROR_MESSAGES.FORBIDDEN);
            }

            const reqData = { ...req.params, ...req.query, ...req.body } as TUserCreationAttributes;
            const existingUser = await this.userService.findOne({ phone: reqData.phone });

            if (existingUser) {
                throw new ApiError(HTTP_STATUS.CONFLICT, USER_ERROR_MESSAGES.ALREADY_EXISTS);
            }

            const resolvedAddress = await this.locationService.resolveAddressFromPincode(reqData.pincode, {
                state: reqData.state,
                district: reqData.district,
                taluka: reqData.taluka,
                village: reqData.village,
            });

            const hasName = typeof reqData.name === "string" && reqData.name.trim().length > 0;
            const createPayload: TUserCreationAttributes = {
                ...reqData,
                ...resolvedAddress,
                isProfileComplete: reqData.isProfileComplete ?? hasName,
            };

            const created = await this.userService.create(createPayload, {
                userId: req.user?.id,
            });
            sendSuccessResponse(res, HTTP_STATUS.CREATED, USER_SUCCESS_MESSAGES.CREATED, created);
        } catch (error) {
            next(error);
        }
    };

    getAll = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            if (!this.isAdminUser(req)) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, USER_ERROR_MESSAGES.FORBIDDEN);
            }

            const reqData = { ...req.params, ...req.query, ...req.body } as TFilterReqData<IUserAttributes>;
            const { where, options } = this.userService.getFilter(reqData);
            const records = await this.userService.findAll(where, options);
            sendSuccessResponse(res, HTTP_STATUS.OK, USER_SUCCESS_MESSAGES.FETCHED, records);
        } catch (error) {
            next(error);
        }
    };

    getAllWithPagination = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            if (!this.isAdminUser(req)) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, USER_ERROR_MESSAGES.FORBIDDEN);
            }

            const reqData = { ...req.params, ...req.query, ...req.body } as TFilterReqData<IUserAttributes>;
            const { where, options } = this.userService.getFilter(reqData);
            const paginatedResult = await this.userService.findAllWithPagination(where, options);
            sendSuccessResponse(res, HTTP_STATUS.OK, USER_SUCCESS_MESSAGES.FETCHED, paginatedResult);
        } catch (error) {
            next(error);
        }
    };

    getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as { id: string };

            if (!this.isAdminUser(req) && req.user?.id !== reqData.id) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, USER_ERROR_MESSAGES.FORBIDDEN);
            }

            const record = await this.userService.findByPk(reqData.id);

            if (!record) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, USER_ERROR_MESSAGES.NOT_FOUND);
            }

            sendSuccessResponse(res, HTTP_STATUS.OK, USER_SUCCESS_MESSAGES.FETCHED_SINGLE, record);
        } catch (error) {
            next(error);
        }
    };

    update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TUserUpdateAttributes & { id: string };
            const { id, ...rawUpdateData } = reqData;
            const isAdmin = this.isAdminUser(req);

            if (!isAdmin && req.user?.id !== id) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, USER_ERROR_MESSAGES.FORBIDDEN);
            }

            const updateData: TUserUpdateAttributes = { ...rawUpdateData };

            if (!isAdmin) {
                delete updateData.userType;
                delete updateData.status;
                delete updateData.phone;
                delete updateData.countryCode;
                delete updateData.lastLoginAt;
            }

            if (updateData.phone) {
                const duplicateUser = await this.userService.findOne({
                    phone: updateData.phone,
                    id: { [Op.ne]: id },
                });
                if (duplicateUser) {
                    throw new ApiError(HTTP_STATUS.CONFLICT, USER_ERROR_MESSAGES.ALREADY_EXISTS);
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

            if (updateData.isProfileComplete === undefined && typeof updateData.name === "string" && updateData.name.trim().length > 0) {
                updateData.isProfileComplete = true;
            }

            const [affectedCount, affectedRows] = await this.userService.update({ id }, updateData, {
                userId: req.user?.id,
            });

            if (affectedCount === 0) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, USER_ERROR_MESSAGES.NOT_FOUND);
            }

            const updatedUser = affectedRows?.[0] ?? null;

            if (updatedUser && (updateData.name !== undefined || updateData.village !== undefined)) {
                await Contact.update(
                    {
                        ...(updateData.name !== undefined && updatedUser.name ? { name: updatedUser.name } : {}),
                        ...(updateData.village !== undefined ? { village: updatedUser.village ?? null } : {}),
                    },
                    {
                        where: { userId: id, isSelf: true },
                    },
                ).catch(() => undefined);
            }

            sendSuccessResponse(res, HTTP_STATUS.OK, USER_SUCCESS_MESSAGES.UPDATED, updatedUser);
        } catch (error) {
            next(error);
        }
    };

    delete = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as { id: string };

            if (!this.isAdminUser(req) && req.user?.id !== reqData.id) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, USER_ERROR_MESSAGES.FORBIDDEN);
            }

            const deletedCount = await this.userService.delete(
                { id: reqData.id },
                {
                    userId: req.user?.id,
                },
            );

            if (deletedCount === 0) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, USER_ERROR_MESSAGES.NOT_FOUND);
            }

            sendSuccessResponse(res, HTTP_STATUS.OK, USER_SUCCESS_MESSAGES.DELETED, { deletedCount });
        } catch (error) {
            next(error);
        }
    };
}
