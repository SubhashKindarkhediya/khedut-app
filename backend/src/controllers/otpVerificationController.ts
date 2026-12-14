import type { NextFunction, Request, Response } from "express";
import { autoInjectable, delay, inject } from "tsyringe";
import { HTTP_STATUS } from "../constants/app";
import { OTP_VERIFICATION_ERROR_MESSAGES } from "../constants/errorMessages";
import { OTP_VERIFICATION_SUCCESS_MESSAGES } from "../constants/successMessages";
import { ApiError } from "../helpers/apiError";
import { sendSuccessResponse } from "../helpers/utils";
import type { IOtpVerificationAttributes } from "../interfaces";
import { OtpVerificationService } from "../services/Concrete/otpVerificationService";
import type { IOtpVerificationService } from "../services/Contracts/IOtpVerificationService";
import type { TFilterReqData, TOtpVerificationCreationAttributes, TOtpVerificationUpdateAttributes } from "../types";

@autoInjectable()
export class OtpVerificationController {
    constructor(
        @inject(delay(() => OtpVerificationService))
        private otpVerificationService: IOtpVerificationService,
    ) {}

    create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TOtpVerificationCreationAttributes;

            const created = await this.otpVerificationService.create(reqData, {
                userId: req.user?.id,
            });

            sendSuccessResponse(res, HTTP_STATUS.CREATED, OTP_VERIFICATION_SUCCESS_MESSAGES.CREATED, created);
        } catch (error) {
            next(error);
        }
    };

    getAll = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TFilterReqData<IOtpVerificationAttributes>;

            const { where, options } = this.otpVerificationService.getFilter(reqData);

            const records = await this.otpVerificationService.findAll(where, options);

            sendSuccessResponse(res, HTTP_STATUS.OK, OTP_VERIFICATION_SUCCESS_MESSAGES.FETCHED, records);
        } catch (error) {
            next(error);
        }
    };

    getAllWithPagination = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TFilterReqData<IOtpVerificationAttributes>;

            const { where, options } = this.otpVerificationService.getFilter(reqData);

            const paginatedResult = await this.otpVerificationService.findAllWithPagination(where, options);

            sendSuccessResponse(res, HTTP_STATUS.OK, OTP_VERIFICATION_SUCCESS_MESSAGES.FETCHED, paginatedResult);
        } catch (error) {
            next(error);
        }
    };

    getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as { id: string };

            const record = await this.otpVerificationService.findByPk(reqData.id);

            if (!record) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, OTP_VERIFICATION_ERROR_MESSAGES.NOT_FOUND);
            }

            sendSuccessResponse(res, HTTP_STATUS.OK, OTP_VERIFICATION_SUCCESS_MESSAGES.FETCHED_SINGLE, record);
        } catch (error) {
            next(error);
        }
    };

    update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TOtpVerificationUpdateAttributes & { id: string };
            const { id, ...updateData } = reqData;

            const [affectedCount, affectedRows] = await this.otpVerificationService.update({ id }, updateData, {
                userId: req.user?.id,
            });

            if (affectedCount === 0) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, OTP_VERIFICATION_ERROR_MESSAGES.NOT_FOUND);
            }

            sendSuccessResponse(res, HTTP_STATUS.OK, OTP_VERIFICATION_SUCCESS_MESSAGES.UPDATED, affectedRows?.[0] ?? null);
        } catch (error) {
            next(error);
        }
    };

    delete = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as { id: string };

            const deletedCount = await this.otpVerificationService.delete(
                { id: reqData.id },
                {
                    userId: req.user?.id,
                },
            );

            if (deletedCount === 0) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, OTP_VERIFICATION_ERROR_MESSAGES.NOT_FOUND);
            }

            sendSuccessResponse(res, HTTP_STATUS.OK, OTP_VERIFICATION_SUCCESS_MESSAGES.DELETED, { deletedCount });
        } catch (error) {
            next(error);
        }
    };
}
