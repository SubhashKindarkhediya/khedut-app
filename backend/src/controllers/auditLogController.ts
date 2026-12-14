import type { NextFunction, Request, Response } from "express";
import { autoInjectable, delay, inject } from "tsyringe";
import { HTTP_STATUS } from "../constants/app";
import { ERROR_MESSAGES } from "../constants/errorMessages";
import { AUDIT_LOG_SUCCESS_MESSAGES } from "../constants/successMessages";
import { ApiError } from "../helpers/apiError";
import { isAdminUser, sendSuccessResponse } from "../helpers/utils";
import { AuditLogService } from "../services/Concrete/auditLogService";
import type { IAuditLogService } from "../services/Contracts/IAuditLogService";
import type { TAuditLogFilterReqData } from "../types";

@autoInjectable()
export class AuditLogController {
    constructor(
        @inject(delay(() => AuditLogService))
        private auditLogService: IAuditLogService,
    ) {}

    getAll = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TAuditLogFilterReqData;

            if (!isAdminUser(req)) {
                reqData.ownerUserId = req.user?.id;
            }

            const { filter, options } = this.auditLogService.getFilter(reqData);
            const records = await this.auditLogService.findAll(filter, options);
            sendSuccessResponse(res, HTTP_STATUS.OK, AUDIT_LOG_SUCCESS_MESSAGES.FETCHED, records);
        } catch (error) {
            next(error);
        }
    };

    getAllWithPagination = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as TAuditLogFilterReqData;

            if (!isAdminUser(req)) {
                reqData.ownerUserId = req.user?.id;
            }

            const { filter, options } = this.auditLogService.getFilter(reqData);
            const paginatedResult = await this.auditLogService.findAllWithPagination(filter, options);
            sendSuccessResponse(res, HTTP_STATUS.OK, AUDIT_LOG_SUCCESS_MESSAGES.FETCHED, paginatedResult);
        } catch (error) {
            next(error);
        }
    };

    getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const requesterUserId = req.user?.id;
            if (!requesterUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const reqData = { ...req.params, ...req.query, ...req.body } as { id: string };
            const record = await this.auditLogService.getAuditLogById(reqData.id, requesterUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, AUDIT_LOG_SUCCESS_MESSAGES.FETCHED_SINGLE, record);
        } catch (error) {
            next(error);
        }
    };
}
