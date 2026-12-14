import type { Transaction } from "sequelize";
import type { CONTACT_TYPE } from "../../constants/app";
import type { IContactAttributes } from "../../interfaces";
import type { Contact } from "../../models/psql/contactModel";
import type { TFilterReqData } from "../../types";
import type { ISequelizeCommonService, ISequelizeFilterResult } from "./ISequelizeCommonService";

export interface IResolveOrCreateContactInput {
    userId: string;
    contactId?: string | null;
    name?: string | null;
    phone?: string | null;
    countryCode?: string | null;
    contactType?: CONTACT_TYPE;
    village?: string | null;
    actorUserId?: string;
    transaction?: Transaction;
}

export interface IContactService extends ISequelizeCommonService<Contact> {
    getFilter(reqData: TFilterReqData<IContactAttributes>): ISequelizeFilterResult<Contact, IContactAttributes>;
    getOrCreateSelfContact(userId: string, options?: { actorUserId?: string; transaction?: Transaction }): Promise<Contact>;
    resolveOrCreateContact(input: IResolveOrCreateContactInput): Promise<Contact>;
}
