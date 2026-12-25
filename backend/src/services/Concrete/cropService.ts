import { type Includeable, Op, type WhereOptions } from "sequelize";
import { injectable } from "tsyringe";
import type { SEASON_TYPE } from "../../constants/app";
import { normalizeToArray, parseSequelizeOrder } from "../../helpers/utils";
import type { ICropAttributes } from "../../interfaces";
import { Crop } from "../../models/psql/cropModel";
import { Farm } from "../../models/psql/farmModel";
import { FarmYear } from "../../models/psql/farmYearModel";
import type { ICropService, TCropFilterReqData } from "../Contracts/ICropService";
import type { ISequelizeFilterResult, ISequelizePaginationFindOptions } from "../Contracts/ISequelizeCommonService";
import { SequelizeCommonService } from "./sequelizeCommonService";

@injectable()
export class CropService extends SequelizeCommonService<Crop> implements ICropService {
    constructor() {
        super(Crop);
    }

    addDocsDetails(): Includeable[] {
        return [
            {
                model: Farm,
                as: "farm",
                attributes: ["id", "name", "landType", "areaValue", "areaUnit", "village"],
                required: false,
            },
            {
                model: FarmYear,
                as: "farmYear",
                attributes: ["id", "label", "isCurrent", "status"],
                required: false,
            },
            {
                model: Crop,
                as: "parentCrop",
                attributes: ["id", "cropName", "cropCode"],
                required: false,
            },
        ];
    }

    getFilter(reqData: TCropFilterReqData): ISequelizeFilterResult<Crop, ICropAttributes> {
        const where: WhereOptions<ICropAttributes> = {};

        if (reqData.id !== undefined) {
            Object.assign(where, { id: { [Op.in]: normalizeToArray(reqData.id) } });
        }

        if (reqData.userId !== undefined) {
            Object.assign(where, { userId: { [Op.in]: normalizeToArray(reqData.userId) } });
        }

        if (reqData.farmId !== undefined) {
            Object.assign(where, { farmId: { [Op.in]: normalizeToArray(reqData.farmId) } });
        }

        if (reqData.farmYearId !== undefined) {
            Object.assign(where, { farmYearId: { [Op.in]: normalizeToArray(reqData.farmYearId) } });
        }

        if (reqData.seasonType !== undefined) {
            const seasonFilters = normalizeToArray(reqData.seasonType).filter((item): item is SEASON_TYPE => Boolean(item));
            if (seasonFilters.length > 0) {
                Object.assign(where, {
                    [Op.or]: [
                        { seasonType: { [Op.in]: seasonFilters } },
                        ...seasonFilters.map((season) => ({
                            seasons: { [Op.contains]: [season] },
                        })),
                    ],
                });
            }
        }

        if (reqData.cropCode !== undefined) {
            Object.assign(where, { cropCode: { [Op.in]: normalizeToArray(reqData.cropCode) } });
        }

        if (reqData.cropName !== undefined) {
            const cropNames = normalizeToArray(reqData.cropName).filter((item): item is string => Boolean(item));
            if (cropNames.length === 1) {
                Object.assign(where, { cropName: { [Op.iLike]: `%${cropNames[0].trim()}%` } });
            } else if (cropNames.length > 1) {
                Object.assign(where, { cropName: { [Op.in]: cropNames } });
            }
        }

        if (reqData.areaUnit !== undefined) {
            Object.assign(where, { areaUnit: { [Op.in]: normalizeToArray(reqData.areaUnit) } });
        }

        if (reqData.status !== undefined) {
            Object.assign(where, { status: { [Op.in]: normalizeToArray(reqData.status) } });
        }

        if (typeof reqData.search === "string" && reqData.search.trim().length > 0) {
            const pattern = `%${reqData.search.trim()}%`;
            Object.assign(where, {
                [Op.or]: [{ cropName: { [Op.iLike]: pattern } }, { variety: { [Op.iLike]: pattern } }, { notes: { [Op.iLike]: pattern } }],
            });
        }

        const includeDetails = reqData.includeDetails !== false;

        const options: ISequelizePaginationFindOptions<Crop> = {
            order: parseSequelizeOrder(reqData.order, reqData.sort),
            ...(includeDetails ? { include: this.addDocsDetails() } : {}),
            ...(reqData.page !== undefined ? { page: Number(reqData.page) } : {}),
            ...(reqData.limit !== undefined ? { limit: Number(reqData.limit) } : {}),
        };

        return { where, options };
    }
}
