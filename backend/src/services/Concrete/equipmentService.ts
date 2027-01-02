import { Op, type WhereOptions } from "sequelize";
import { injectable } from "tsyringe";
import { normalizeToArray, parseSequelizeOrder } from "../../helpers/utils";
import type { IEquipmentAttributes } from "../../interfaces";
import { Equipment } from "../../models/psql/equipmentModel";
import type { TFilterReqData } from "../../types";
import type { IEquipmentService } from "../Contracts/IEquipmentService";
import type { ISequelizeFilterResult, ISequelizePaginationFindOptions } from "../Contracts/ISequelizeCommonService";
import { SequelizeCommonService } from "./sequelizeCommonService";

const applyStringFilter = (where: WhereOptions<IEquipmentAttributes>, field: keyof IEquipmentAttributes, rawValue: unknown): void => {
    const values = normalizeToArray(rawValue as string | string[]).filter((item): item is string => Boolean(item));
    if (values.length === 1) {
        Object.assign(where, { [field]: { [Op.iLike]: `%${values[0].trim()}%` } });
    } else if (values.length > 1) {
        Object.assign(where, { [field]: { [Op.in]: values } });
    }
};

@injectable()
export class EquipmentService extends SequelizeCommonService<Equipment> implements IEquipmentService {
    constructor() {
        super(Equipment);
    }

    getFilter(reqData: TFilterReqData<IEquipmentAttributes>): ISequelizeFilterResult<Equipment, IEquipmentAttributes> {
        const where: WhereOptions<IEquipmentAttributes> = {};

        if (reqData.id !== undefined) {
            Object.assign(where, { id: { [Op.in]: normalizeToArray(reqData.id) } });
        }

        if (reqData.userId !== undefined) {
            Object.assign(where, { userId: { [Op.in]: normalizeToArray(reqData.userId) } });
        }

        if (reqData.name !== undefined) {
            applyStringFilter(where, "name", reqData.name);
        }

        if (reqData.category !== undefined) {
            Object.assign(where, { category: { [Op.in]: normalizeToArray(reqData.category) } });
        }

        if (reqData.brandModel !== undefined) {
            applyStringFilter(where, "brandModel", reqData.brandModel);
        }

        if (reqData.status !== undefined) {
            Object.assign(where, { status: { [Op.in]: normalizeToArray(reqData.status) } });
        }

        if (typeof reqData.search === "string" && reqData.search.trim().length > 0) {
            const pattern = `%${reqData.search.trim()}%`;
            Object.assign(where, {
                [Op.or]: [{ name: { [Op.iLike]: pattern } }, { brandModel: { [Op.iLike]: pattern } }, { notes: { [Op.iLike]: pattern } }],
            });
        }

        const options: ISequelizePaginationFindOptions<Equipment> = {
            order: parseSequelizeOrder(reqData.order, reqData.sort),
            ...(reqData.page !== undefined ? { page: Number(reqData.page) } : {}),
            ...(reqData.limit !== undefined ? { limit: Number(reqData.limit) } : {}),
        };

        return { where, options };
    }
}
