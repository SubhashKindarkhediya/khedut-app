import { Op, type Transaction, type WhereOptions } from "sequelize";
import { injectable } from "tsyringe";
import { COMMON_STATUS, CONTACT_TYPE, HTTP_STATUS } from "../../constants/app";
import { CONTACT_ERROR_MESSAGES, ERROR_MESSAGES } from "../../constants/errorMessages";
import { ApiError } from "../../helpers/apiError";
import { normalizeOptionalString, normalizeToArray, parseSequelizeOrder } from "../../helpers/utils";
import type { IContactAttributes } from "../../interfaces";
import { Contact } from "../../models/psql/contactModel";
import { User } from "../../models/psql/userModel";
import type { TFilterReqData } from "../../types";
import type { IContactService, IResolveOrCreateContactInput } from "../Contracts/IContactService";
import type { ISequelizeFilterResult, ISequelizePaginationFindOptions } from "../Contracts/ISequelizeCommonService";
import { SequelizeCommonService } from "./sequelizeCommonService";

@injectable()
export class ContactService extends SequelizeCommonService<Contact> implements IContactService {
    constructor() {
        super(Contact);
    }

    getFilter(reqData: TFilterReqData<IContactAttributes>): ISequelizeFilterResult<Contact, IContactAttributes> {
        const where: WhereOptions<IContactAttributes> = {};

        if (reqData.id !== undefined) {
            Object.assign(where, { id: { [Op.in]: normalizeToArray(reqData.id) } });
        }

        if (reqData.userId !== undefined) {
            Object.assign(where, { userId: { [Op.in]: normalizeToArray(reqData.userId) } });
        }

        if (reqData.name !== undefined) {
            const names = normalizeToArray(reqData.name).filter((item): item is string => Boolean(item));
            if (names.length === 1) {
                Object.assign(where, { name: { [Op.iLike]: `%${names[0].trim()}%` } });
            } else if (names.length > 1) {
                Object.assign(where, { name: { [Op.in]: names } });
            }
        }

        if (reqData.countryCode !== undefined) {
            Object.assign(where, { countryCode: reqData.countryCode });
        }

        if (reqData.phone !== undefined) {
            Object.assign(where, { phone: { [Op.in]: normalizeToArray(reqData.phone) } });
        }

        if (reqData.contactType !== undefined) {
            Object.assign(where, { contactType: { [Op.in]: normalizeToArray(reqData.contactType) } });
        }

        if (reqData.village !== undefined) {
            const villages = normalizeToArray(reqData.village).filter((item): item is string => Boolean(item));
            if (villages.length === 1) {
                Object.assign(where, { village: { [Op.iLike]: `%${villages[0].trim()}%` } });
            } else if (villages.length > 1) {
                Object.assign(where, { village: { [Op.in]: villages } });
            }
        }

        if (reqData.isSelf !== undefined) {
            const isSelfBool = reqData.isSelf === true || String(reqData.isSelf) === "true";
            Object.assign(where, { isSelf: isSelfBool });
        }

        if (reqData.linkedUserId !== undefined) {
            Object.assign(where, { linkedUserId: { [Op.in]: normalizeToArray(reqData.linkedUserId) } });
        }

        if (reqData.status !== undefined) {
            Object.assign(where, { status: { [Op.in]: normalizeToArray(reqData.status) } });
        }

        if (typeof reqData.search === "string" && reqData.search.trim().length > 0) {
            const pattern = `%${reqData.search.trim()}%`;
            Object.assign(where, {
                [Op.or]: [{ name: { [Op.iLike]: pattern } }, { phone: { [Op.iLike]: pattern } }, { village: { [Op.iLike]: pattern } }, { notes: { [Op.iLike]: pattern } }],
            });
        }

        const options: ISequelizePaginationFindOptions<Contact> = {
            order: parseSequelizeOrder(reqData.order, reqData.sort),
            ...(reqData.page !== undefined ? { page: Number(reqData.page) } : {}),
            ...(reqData.limit !== undefined ? { limit: Number(reqData.limit) } : {}),
        };

        return { where, options };
    }

    async getOrCreateSelfContact(userId: string, options: { actorUserId?: string; transaction?: Transaction } = {}): Promise<Contact> {
        const existingSelf = await this.findOne({ userId, isSelf: true }, { transaction: options.transaction });
        if (existingSelf) {
            return existingSelf;
        }

        const user = await User.findByPk(userId, { transaction: options.transaction });
        const selfName = user?.name?.trim() || "પોતે";

        return this.create(
            {
                userId,
                name: selfName,
                countryCode: user?.countryCode || "+91",
                phone: user?.phone ?? null,
                contactType: CONTACT_TYPE.PARTNER,
                village: user?.village ?? null,
                isSelf: true,
                linkedUserId: userId,
                status: COMMON_STATUS.ACTIVE,
            },
            {
                transaction: options.transaction,
                userId: options.actorUserId ?? userId,
            },
        );
    }

    async resolveOrCreateContact(input: IResolveOrCreateContactInput): Promise<Contact> {
        const cleanContactId = normalizeOptionalString(input.contactId);
        if (cleanContactId) {
            const existing = await this.findByPk(cleanContactId, { transaction: input.transaction });
            if (!existing) {
                throw new ApiError(HTTP_STATUS.NOT_FOUND, CONTACT_ERROR_MESSAGES.NOT_FOUND);
            }
            if (existing.userId !== input.userId) {
                throw new ApiError(HTTP_STATUS.FORBIDDEN, CONTACT_ERROR_MESSAGES.FORBIDDEN);
            }
            return existing;
        }

        const cleanPhone = normalizeOptionalString(input.phone);
        if (cleanPhone) {
            const existingByPhone = await this.findOne({ userId: input.userId, phone: cleanPhone }, { transaction: input.transaction });
            if (existingByPhone) {
                return existingByPhone;
            }
        }

        const cleanName = normalizeOptionalString(input.name);
        if (!cleanName) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, ERROR_MESSAGES.VALIDATION_ERROR);
        }

        if (!cleanPhone) {
            const existingByName = await this.findOne(
                {
                    userId: input.userId,
                    name: { [Op.iLike]: cleanName },
                    ...(input.contactType ? { contactType: input.contactType } : {}),
                },
                { transaction: input.transaction },
            );
            if (existingByName) {
                return existingByName;
            }
        }

        return this.create(
            {
                userId: input.userId,
                name: cleanName,
                countryCode: normalizeOptionalString(input.countryCode) ?? "+91",
                phone: cleanPhone ?? null,
                contactType: input.contactType ?? CONTACT_TYPE.OTHER,
                village: normalizeOptionalString(input.village) ?? null,
                isSelf: false,
                status: COMMON_STATUS.ACTIVE,
            },
            {
                transaction: input.transaction,
                userId: input.actorUserId ?? input.userId,
            },
        );
    }
}
