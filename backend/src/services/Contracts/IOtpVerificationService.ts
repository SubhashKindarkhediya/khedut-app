import type { IOtpVerificationAttributes } from "../../interfaces";
import type { OtpVerification } from "../../models/psql/otpVerificationModel";
import type { TFilterReqData } from "../../types";
import type { ISequelizeCommonService, ISequelizeFilterResult } from "./ISequelizeCommonService";

export interface IOtpVerificationService extends ISequelizeCommonService<OtpVerification> {
    getFilter(reqData: TFilterReqData<IOtpVerificationAttributes>): ISequelizeFilterResult<OtpVerification, IOtpVerificationAttributes>;
}
