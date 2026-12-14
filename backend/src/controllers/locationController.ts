import type { NextFunction, Request, Response } from "express";
import { autoInjectable, delay, inject } from "tsyringe";
import { HTTP_STATUS } from "../constants/app";
import { LOCATION_SUCCESS_MESSAGES } from "../constants/successMessages";
import { sendSuccessResponse } from "../helpers/utils";
import { LocationService } from "../services/Concrete/locationService";
import type { ILocationService } from "../services/Contracts/ILocationService";

@autoInjectable()
export class LocationController {
    constructor(
        @inject(delay(() => LocationService))
        private locationService: ILocationService,
    ) {}

    lookupByPincode = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as { pincode: string };
            const result = await this.locationService.lookupByPincode(reqData.pincode);
            sendSuccessResponse(res, HTTP_STATUS.OK, LOCATION_SUCCESS_MESSAGES.PINCODE_FETCHED, result);
        } catch (error) {
            next(error);
        }
    };

    searchOffices = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reqData = { ...req.params, ...req.query, ...req.body } as {
                q: string;
                state?: string;
                district?: string;
                limit?: number;
            };
            const result = await this.locationService.searchOffices(reqData.q, reqData.state, reqData.district, reqData.limit);
            sendSuccessResponse(res, HTTP_STATUS.OK, LOCATION_SUCCESS_MESSAGES.OFFICES_SEARCHED, result);
        } catch (error) {
            next(error);
        }
    };
}
