import type { Transaction } from "sequelize";
import type { PAYMENT_TARGET_TYPE } from "../../constants/app";
import type { IPaymentAttributes } from "../../interfaces";
import type { Payment } from "../../models/psql/paymentModel";
import type { TFilterReqData, TPaymentCreatePayload, TPaymentUpdatePayload } from "../../types";
import type { ISequelizeCommonService, ISequelizeFilterResult } from "./ISequelizeCommonService";

export type TPaymentFilterReqData = TFilterReqData<IPaymentAttributes> & {
    startDate?: Date | string;
    endDate?: Date | string;
};

export interface IPaymentService extends ISequelizeCommonService<Payment> {
    getFilter(reqData: TPaymentFilterReqData): ISequelizeFilterResult<Payment, IPaymentAttributes>;
    recordPayment(payload: TPaymentCreatePayload, actorUserId: string, isAdmin: boolean, externalTransaction?: Transaction): Promise<Payment>;
    updatePayment(payload: TPaymentUpdatePayload, actorUserId: string, isAdmin: boolean): Promise<Payment | null>;
    deletePayment(id: string, actorUserId: string, isAdmin: boolean): Promise<{ deletedCount: number }>;
    recalculateTargetSummary(targetType: PAYMENT_TARGET_TYPE, targetId: string, transaction: Transaction, actorUserId?: string): Promise<void>;
}
