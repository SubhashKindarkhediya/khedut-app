import { Op, type WhereOptions } from "sequelize";
import { injectable } from "tsyringe";
import { normalizeToArray, parseSequelizeOrder } from "../../helpers/utils";
import type { IFarmAttributes } from "../../interfaces";
import { Farm } from "../../models/psql/farmModel";
import type { TFilterReqData } from "../../types";
import type { IFarmService } from "../Contracts/IFarmService";
import type { ISequelizeFilterResult, ISequelizePaginationFindOptions } from "../Contracts/ISequelizeCommonService";
import { SequelizeCommonService } from "./sequelizeCommonService";

const applyStringFilter = (where: WhereOptions<IFarmAttributes>, field: keyof IFarmAttributes, rawValue: unknown): void => {
    const values = normalizeToArray(rawValue as string | string[]).filter((item): item is string => Boolean(item));
    if (values.length === 1) {
        Object.assign(where, { [field]: { [Op.iLike]: `%${values[0].trim()}%` } });
    } else if (values.length > 1) {
        Object.assign(where, { [field]: { [Op.in]: values } });
    }
};

@injectable()
export class FarmService extends SequelizeCommonService<Farm> implements IFarmService {
    constructor() {
        super(Farm);
    }

    getFilter(reqData: TFilterReqData<IFarmAttributes>): ISequelizeFilterResult<Farm, IFarmAttributes> {
        const where: WhereOptions<IFarmAttributes> = {};

        if (reqData.id !== undefined) {
            Object.assign(where, { id: { [Op.in]: normalizeToArray(reqData.id) } });
        }

        if (reqData.userId !== undefined) {
            Object.assign(where, { userId: { [Op.in]: normalizeToArray(reqData.userId) } });
        }

        if (reqData.name !== undefined) {
            applyStringFilter(where, "name", reqData.name);
        }

        if (reqData.landType !== undefined) {
            Object.assign(where, { landType: { [Op.in]: normalizeToArray(reqData.landType) } });
        }

        if (reqData.areaUnit !== undefined) {
            Object.assign(where, { areaUnit: { [Op.in]: normalizeToArray(reqData.areaUnit) } });
        }

        if (reqData.pincode !== undefined) {
            Object.assign(where, { pincode: { [Op.in]: normalizeToArray(reqData.pincode) } });
        }

        if (reqData.state !== undefined) {
            applyStringFilter(where, "state", reqData.state);
        }

        if (reqData.district !== undefined) {
            applyStringFilter(where, "district", reqData.district);
        }

        if (reqData.taluka !== undefined) {
            applyStringFilter(where, "taluka", reqData.taluka);
        }

        if (reqData.village !== undefined) {
            applyStringFilter(where, "village", reqData.village);
        }

        if (reqData.surveyNo !== undefined) {
            applyStringFilter(where, "surveyNo", reqData.surveyNo);
        }

        if (reqData.khataNo !== undefined) {
            applyStringFilter(where, "khataNo", reqData.khataNo);
        }

        if (reqData.status !== undefined) {
            Object.assign(where, { status: { [Op.in]: normalizeToArray(reqData.status) } });
        }

        if (typeof reqData.search === "string" && reqData.search.trim().length > 0) {
            const pattern = `%${reqData.search.trim()}%`;
            Object.assign(where, {
                [Op.or]: [
                    { name: { [Op.iLike]: pattern } },
                    { pincode: { [Op.iLike]: pattern } },
                    { state: { [Op.iLike]: pattern } },
                    { district: { [Op.iLike]: pattern } },
                    { taluka: { [Op.iLike]: pattern } },
                    { village: { [Op.iLike]: pattern } },
                    { surveyNo: { [Op.iLike]: pattern } },
                    { khataNo: { [Op.iLike]: pattern } },
                    { notes: { [Op.iLike]: pattern } },
                ],
            });
        }

        const options: ISequelizePaginationFindOptions<Farm> = {
            order: parseSequelizeOrder(reqData.order, reqData.sort),
            ...(reqData.page !== undefined ? { page: Number(reqData.page) } : {}),
            ...(reqData.limit !== undefined ? { limit: Number(reqData.limit) } : {}),
        };

        return { where, options };
    }
}
