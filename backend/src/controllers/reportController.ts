import type { NextFunction, Request, Response } from "express";
import { autoInjectable, delay, inject } from "tsyringe";
import { HTTP_STATUS } from "../constants/app";
import { ERROR_MESSAGES } from "../constants/errorMessages";
import { REPORT_SUCCESS_MESSAGES } from "../constants/successMessages";
import { ApiError } from "../helpers/apiError";
import { isAdminUser, sendSuccessResponse } from "../helpers/utils";
import { ReportService } from "../services/Concrete/reportService";
import type { IReportService } from "../services/Contracts/IReportService";
import type { TPartyLedgerQuery, TReportFilterQuery } from "../types";

@autoInjectable()
export class ReportController {
    constructor(
        @inject(delay(() => ReportService))
        private reportService: IReportService,
    ) {}

    dashboard = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const requesterUserId = req.user?.id;
            if (!requesterUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const reqData = { ...req.params, ...req.query, ...req.body } as TReportFilterQuery;
            const data = await this.reportService.getDashboardSummary(reqData, requesterUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, REPORT_SUCCESS_MESSAGES.DASHBOARD_FETCHED, data);
        } catch (error) {
            next(error);
        }
    };

    cropProfitLoss = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const requesterUserId = req.user?.id;
            if (!requesterUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const reqData = { ...req.params, ...req.query, ...req.body } as TReportFilterQuery;
            const data = await this.reportService.getCropProfitLoss(reqData, requesterUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, REPORT_SUCCESS_MESSAGES.CROP_PNL_FETCHED, data);
        } catch (error) {
            next(error);
        }
    };

    expenseBreakdown = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const requesterUserId = req.user?.id;
            if (!requesterUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const reqData = { ...req.params, ...req.query, ...req.body } as TReportFilterQuery;
            const data = await this.reportService.getExpenseBreakdown(reqData, requesterUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, REPORT_SUCCESS_MESSAGES.EXPENSE_BREAKDOWN_FETCHED, data);
        } catch (error) {
            next(error);
        }
    };

    pendingDues = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const requesterUserId = req.user?.id;
            if (!requesterUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const reqData = { ...req.params, ...req.query, ...req.body } as TReportFilterQuery;
            const data = await this.reportService.getPendingDues(reqData, requesterUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, REPORT_SUCCESS_MESSAGES.PENDING_DUES_FETCHED, data);
        } catch (error) {
            next(error);
        }
    };

    partyLedger = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const requesterUserId = req.user?.id;
            if (!requesterUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const reqData = { ...req.params, ...req.query, ...req.body } as TPartyLedgerQuery;
            const data = await this.reportService.getPartyLedger(reqData, requesterUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, REPORT_SUCCESS_MESSAGES.PARTY_LEDGER_FETCHED, data);
        } catch (error) {
            next(error);
        }
    };
}
