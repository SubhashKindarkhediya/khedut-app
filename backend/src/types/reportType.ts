import type { SEASON_TYPE } from "../constants/app";

export type TReportFilterQuery = {
    userId?: string;
    farmYearId?: string | null;
    seasonType?: SEASON_TYPE;
    farmId?: string | null;
    cropId?: string | null;
    contactId?: string | null;
};

export type TPartyLedgerQuery = {
    userId?: string;
    contactId: string;
    farmYearId?: string | null;
};
