import { Op, type WhereOptions } from "sequelize";
import { injectable } from "tsyringe";
import { normalizeToArray, parseSequelizeOrder } from "../../helpers/utils";
import type { IUserAttributes } from "../../interfaces";
import { User } from "../../models/psql/userModel";
import type { TFilterReqData } from "../../types";
import type { ISequelizeFilterResult, ISequelizePaginationFindOptions } from "../Contracts/ISequelizeCommonService";
import type { IUserService } from "../Contracts/IUserService";
import { SequelizeCommonService } from "./sequelizeCommonService";

@injectable()
export class UserService extends SequelizeCommonService<User> implements IUserService {
    constructor() {
        super(User);
    }

    getFilter(reqData: TFilterReqData<IUserAttributes>): ISequelizeFilterResult<User, IUserAttributes> {
        const where: WhereOptions<IUserAttributes> = {};

        if (reqData.id !== undefined) {
            Object.assign(where, { id: { [Op.in]: normalizeToArray(reqData.id) } });
        }

        if (reqData.countryCode !== undefined) {
            Object.assign(where, { countryCode: { [Op.in]: normalizeToArray(reqData.countryCode) } });
        }

        if (reqData.phone !== undefined) {
            Object.assign(where, { phone: { [Op.in]: normalizeToArray(reqData.phone) } });
        }

        if (reqData.name !== undefined && reqData.name !== null) {
            const names = normalizeToArray(reqData.name).filter((item): item is string => Boolean(item));
            if (names.length === 1) {
                Object.assign(where, { name: { [Op.iLike]: `%${names[0].trim()}%` } });
            } else if (names.length > 1) {
                Object.assign(where, { name: { [Op.in]: names } });
            }
        }

        if (reqData.language !== undefined) {
            Object.assign(where, { language: { [Op.in]: normalizeToArray(reqData.language) } });
        }

        if (reqData.userType !== undefined) {
            Object.assign(where, { userType: { [Op.in]: normalizeToArray(reqData.userType) } });
        }

        if (reqData.village !== undefined && reqData.village !== null) {
            const villages = normalizeToArray(reqData.village).filter((item): item is string => Boolean(item));
            if (villages.length === 1) {
                Object.assign(where, { village: { [Op.iLike]: `%${villages[0].trim()}%` } });
            } else if (villages.length > 1) {
                Object.assign(where, { village: { [Op.in]: villages } });
            }
        }

        if (reqData.taluka !== undefined && reqData.taluka !== null) {
            const talukas = normalizeToArray(reqData.taluka).filter((item): item is string => Boolean(item));
            if (talukas.length === 1) {
                Object.assign(where, { taluka: { [Op.iLike]: `%${talukas[0].trim()}%` } });
            } else if (talukas.length > 1) {
                Object.assign(where, { taluka: { [Op.in]: talukas } });
            }
        }

        if (reqData.district !== undefined && reqData.district !== null) {
            const districts = normalizeToArray(reqData.district).filter((item): item is string => Boolean(item));
            if (districts.length === 1) {
                Object.assign(where, { district: { [Op.iLike]: `%${districts[0].trim()}%` } });
            } else if (districts.length > 1) {
                Object.assign(where, { district: { [Op.in]: districts } });
            }
        }

        if (reqData.state !== undefined && reqData.state !== null) {
            const states = normalizeToArray(reqData.state).filter((item): item is string => Boolean(item));
            if (states.length === 1) {
                Object.assign(where, { state: { [Op.iLike]: `%${states[0].trim()}%` } });
            } else if (states.length > 1) {
                Object.assign(where, { state: { [Op.in]: states } });
            }
        }

        if (reqData.pincode !== undefined && reqData.pincode !== null) {
            Object.assign(where, { pincode: { [Op.in]: normalizeToArray(reqData.pincode) } });
        }

        if (reqData.isProfileComplete !== undefined) {
            Object.assign(where, { isProfileComplete: Boolean(reqData.isProfileComplete) });
        }

        if (reqData.status !== undefined) {
            Object.assign(where, { status: { [Op.in]: normalizeToArray(reqData.status) } });
        }

        if (typeof reqData.search === "string" && reqData.search.trim().length > 0) {
            const pattern = `%${reqData.search.trim()}%`;
            Object.assign(where, {
                [Op.or]: [
                    { name: { [Op.iLike]: pattern } },
                    { phone: { [Op.iLike]: pattern } },
                    { village: { [Op.iLike]: pattern } },
                    { taluka: { [Op.iLike]: pattern } },
                    { district: { [Op.iLike]: pattern } },
                    { state: { [Op.iLike]: pattern } },
                    { pincode: { [Op.iLike]: pattern } },
                ],
            });
        }

        const options: ISequelizePaginationFindOptions<User> = {
            order: parseSequelizeOrder(reqData.order, reqData.sort),
            ...(reqData.page !== undefined ? { page: Number(reqData.page) } : {}),
            ...(reqData.limit !== undefined ? { limit: Number(reqData.limit) } : {}),
        };

        return { where, options };
    }
}
