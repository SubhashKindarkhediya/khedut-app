import { Op, type WhereOptions } from "sequelize";
import { injectable } from "tsyringe";
import { normalizeToArray, parseSequelizeOrder } from "../../helpers/utils";
import type { IOtpVerificationAttributes } from "../../interfaces";
import { OtpVerification } from "../../models/psql/otpVerificationModel";
import type { TFilterReqData } from "../../types";
import type { IOtpVerificationService } from "../Contracts/IOtpVerificationService";
import type { ISequelizeFilterResult, ISequelizePaginationFindOptions } from "../Contracts/ISequelizeCommonService";
import { SequelizeCommonService } from "./sequelizeCommonService";

@injectable()
export class OtpVerificationService extends SequelizeCommonService<OtpVerification> implements IOtpVerificationService {
    constructor() {
        super(OtpVerification);
    }

    getFilter(reqData: TFilterReqData<IOtpVerificationAttributes>): ISequelizeFilterResult<OtpVerification, IOtpVerificationAttributes> {
        const where: WhereOptions<IOtpVerificationAttributes> = {};

        if (reqData.id !== undefined) {
            Object.assign(where, { id: { [Op.in]: normalizeToArray(reqData.id) } });
        }

        if (reqData.countryCode !== undefined) {
            Object.assign(where, { countryCode: { [Op.in]: normalizeToArray(reqData.countryCode) } });
        }

        if (reqData.phone !== undefined) {
            Object.assign(where, { phone: { [Op.in]: normalizeToArray(reqData.phone) } });
        }

        if (reqData.otpCode !== undefined) {
            Object.assign(where, { otpCode: { [Op.in]: normalizeToArray(reqData.otpCode) } });
        }

        if (reqData.purpose !== undefined) {
            Object.assign(where, { purpose: { [Op.in]: normalizeToArray(reqData.purpose) } });
        }

        if (reqData.attempts !== undefined) {
            Object.assign(where, { attempts: Number(reqData.attempts) });
        }

        if (reqData.isVerified !== undefined) {
            Object.assign(where, { isVerified: Boolean(reqData.isVerified) });
        }

        if (typeof reqData.search === "string" && reqData.search.trim().length > 0) {
            const pattern = `%${reqData.search.trim()}%`;
            Object.assign(where, {
                [Op.or]: [{ phone: { [Op.iLike]: pattern } }, { otpCode: { [Op.iLike]: pattern } }, { purpose: { [Op.iLike]: pattern } }],
            });
        }

        const options: ISequelizePaginationFindOptions<OtpVerification> = {
            order: parseSequelizeOrder(reqData.order, reqData.sort),
            ...(reqData.page !== undefined ? { page: Number(reqData.page) } : {}),
            ...(reqData.limit !== undefined ? { limit: Number(reqData.limit) } : {}),
        };

        return { where, options };
    }
}
