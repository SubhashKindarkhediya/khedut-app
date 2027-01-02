import type { NextFunction, Request, Response } from "express";
import { autoInjectable, delay, inject } from "tsyringe";
import { HTTP_STATUS } from "../constants/app";
import { ERROR_MESSAGES } from "../constants/errorMessages";
import { EQUIPMENT_REPORT_SUCCESS_MESSAGES } from "../constants/successMessages";
import { ApiError } from "../helpers/apiError";
import { isAdminUser, sendSuccessResponse } from "../helpers/utils";
import { EquipmentReportService } from "../services/Concrete/equipmentReportService";
import type { IEquipmentReportService } from "../services/Contracts/IEquipmentReportService";
import type { TEquipmentReportFilterQuery } from "../types";

@autoInjectable()
export class EquipmentReportController {
    constructor(
        @inject(delay(() => EquipmentReportService))
        private equipmentReportService: IEquipmentReportService,
    ) {}

    dashboard = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const requesterUserId = req.user?.id;
            if (!requesterUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const query = { ...req.params, ...req.query, ...req.body } as TEquipmentReportFilterQuery;
            const data = await this.equipmentReportService.getDashboardSummary(query, requesterUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, EQUIPMENT_REPORT_SUCCESS_MESSAGES.DASHBOARD_FETCHED, data);
        } catch (error) {
            next(error);
        }
    };

    byEquipment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const requesterUserId = req.user?.id;
            if (!requesterUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const query = { ...req.params, ...req.query, ...req.body } as TEquipmentReportFilterQuery;
            const data = await this.equipmentReportService.getByEquipmentReport(query, requesterUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, EQUIPMENT_REPORT_SUCCESS_MESSAGES.BY_EQUIPMENT_FETCHED, data);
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

            const query = { ...req.params, ...req.query, ...req.body } as TEquipmentReportFilterQuery;
            const data = await this.equipmentReportService.getPartyLedger(query, requesterUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, EQUIPMENT_REPORT_SUCCESS_MESSAGES.PARTY_LEDGER_FETCHED, data);
        } catch (error) {
            next(error);
        }
    };

    driverLedger = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const requesterUserId = req.user?.id;
            if (!requesterUserId) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED);
            }

            const query = { ...req.params, ...req.query, ...req.body } as TEquipmentReportFilterQuery;
            const data = await this.equipmentReportService.getDriverLedger(query, requesterUserId, isAdminUser(req));
            sendSuccessResponse(res, HTTP_STATUS.OK, EQUIPMENT_REPORT_SUCCESS_MESSAGES.DRIVER_LEDGER_FETCHED, data);
        } catch (error) {
            next(error);
        }
    };
}
