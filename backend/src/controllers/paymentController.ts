import type { NextFunction, Request, Response } from "express";
import { autoInjectable, delay, inject } from "tsyringe";
import { HTTP_STATUS } from "../constants/app";
import { ERROR_MESSAGES } from "../constants/errorMessages";
import { PAYMENT_SUCCESS_MESSAGES } from "../constants/successMessages";
import { ApiError } from "../helpers/apiError";
import { isAdminUser, sendSuccessResponse } from "../helpers/utils";
import { PaymentService } from "../services/Concrete/paymentService";
import type { IPaymentService, TPaymentFilterReqData } from "../services/Contracts/IPaymentService";
import type { TPaymentCreatePayload, TPaymentUpdatePayload } from "../types";

@autoInjectable()
export class PaymentController {
    constructor(
        @inject(delay(() => PaymentService))
        private paymentService: IPaymentService,
    ) {}

    create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const actorUserId = req.user?.id;
            if (!actorUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const reqData = { ...req.params, ...req.query, ...req.body } as TPaymentCreatePayload;
            const created = await this.paymentService.recordPayment(reqData, actorUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.CREATED, PAYMENT_SUCCESS_MESSAGES.CREATED, created);
        } catch (error) {
            next(error);
        }
    };

    getAll = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TPaymentFilterReqData;

            if (!isAdminUser(req)) {
                reqData.userId = req.user?.id;
            }

            const { where, options } = this.paymentService.getFilter(reqData);
            const records = await this.paymentService.findAll(where, options);
            sendSuccessResponse(res, HTTP_STATUS.OK, PAYMENT_SUCCESS_MESSAGES.FETCHED, records);
        } catch (error) {
            next(error);
        }
    };

    getAllWithPagination = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TPaymentFilterReqData;

            if (!isAdminUser(req)) {
                reqData.userId = req.user?.id;
            }

            const { where, options } = this.paymentService.getFilter(reqData);
            const paginatedResult = await this.paymentService.findAllWithPagination(where, options);
            sendSuccessResponse(res, HTTP_STATUS.OK, PAYMENT_SUCCESS_MESSAGES.FETCHED, paginatedResult);
        } catch (error) {
            next(error);
        }
    };

    getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as { id: string };
            const { options } = this.paymentService.getFilter({});
            const record = await this.paymentService.findByPk(reqData.id, { include: options.include });

            if (!record) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, ERROR_MESSAGES.RECORD_NOT_FOUND);
            }

            if (!isAdminUser(req) && record.userId !== req.user?.id) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, ERROR_MESSAGES.FORBIDDEN);
            }

            sendSuccessResponse(res, HTTP_STATUS.OK, PAYMENT_SUCCESS_MESSAGES.FETCHED_SINGLE, record);
        } catch (error) {
            next(error);
        }
    };

    update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const actorUserId = req.user?.id;
            if (!actorUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const reqData = { ...req.params, ...req.query, ...req.body } as TPaymentUpdatePayload;
            const updated = await this.paymentService.updatePayment(reqData, actorUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, PAYMENT_SUCCESS_MESSAGES.UPDATED, updated);
        } catch (error) {
            next(error);
        }
    };

    delete = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const actorUserId = req.user?.id;
            if (!actorUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const reqData = { ...req.params, ...req.query, ...req.body } as { id: string };
            const result = await this.paymentService.deletePayment(reqData.id, actorUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, PAYMENT_SUCCESS_MESSAGES.DELETED, result);
        } catch (error) {
            next(error);
        }
    };
}
