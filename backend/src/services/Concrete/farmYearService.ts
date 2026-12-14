import { Op, type WhereOptions } from "sequelize";
import { injectable } from "tsyringe";
import { normalizeToArray, parseSequelizeOrder } from "../../helpers/utils";
import type { IFarmYearAttributes } from "../../interfaces";
import { FarmYear } from "../../models/psql/farmYearModel";
import type { TFilterReqData } from "../../types";
import type { IFarmYearService } from "../Contracts/IFarmYearService";
import type { ISequelizeFilterResult, ISequelizePaginationFindOptions } from "../Contracts/ISequelizeCommonService";
import { SequelizeCommonService } from "./sequelizeCommonService";

@injectable()
export class FarmYearService extends SequelizeCommonService<FarmYear> implements IFarmYearService {
    constructor() {
        super(FarmYear);
    }

    getFilter(reqData: TFilterReqData<IFarmYearAttributes>): ISequelizeFilterResult<FarmYear, IFarmYearAttributes> {
        const where: WhereOptions<IFarmYearAttributes> = {};

        if (reqData.id !== undefined) {
            Object.assign(where, { id: { [Op.in]: normalizeToArray(reqData.id) } });
        }

        if (reqData.userId !== undefined) {
            Object.assign(where, { userId: { [Op.in]: normalizeToArray(reqData.userId) } });
        }

        if (reqData.label !== undefined) {
            const labels = normalizeToArray(reqData.label).filter((item): item is string => Boolean(item));
            if (labels.length === 1) {
                Object.assign(where, { label: { [Op.iLike]: `%${labels[0].trim()}%` } });
            } else if (labels.length > 1) {
                Object.assign(where, { label: { [Op.in]: labels } });
            }
        }

        if (reqData.startDate !== undefined) {
            Object.assign(where, { startDate: reqData.startDate });
        }

        if (reqData.endDate !== undefined) {
            Object.assign(where, { endDate: reqData.endDate });
        }

        if (reqData.isCurrent !== undefined) {
            Object.assign(where, { isCurrent: Boolean(reqData.isCurrent) });
        }

        if (reqData.status !== undefined) {
            Object.assign(where, { status: { [Op.in]: normalizeToArray(reqData.status) } });
        }

        if (typeof reqData.search === "string" && reqData.search.trim().length > 0) {
            const pattern = `%${reqData.search.trim()}%`;
            Object.assign(where, {
                [Op.or]: [{ label: { [Op.iLike]: pattern } }],
            });
        }

        const options: ISequelizePaginationFindOptions<FarmYear> = {
            order: parseSequelizeOrder(reqData.order, reqData.sort),
            ...(reqData.page !== undefined ? { page: Number(reqData.page) } : {}),
            ...(reqData.limit !== undefined ? { limit: Number(reqData.limit) } : {}),
        };

        return { where, options };
    }
}
