import type { TEquipmentReportFilterQuery } from "../../types";

export interface IEquipmentReportService {
    getDashboardSummary(query: TEquipmentReportFilterQuery, requesterUserId: string, isAdmin: boolean): Promise<Record<string, unknown>>;
    getByEquipmentReport(query: TEquipmentReportFilterQuery, requesterUserId: string, isAdmin: boolean): Promise<Record<string, unknown>>;
    getPartyLedger(query: TEquipmentReportFilterQuery, requesterUserId: string, isAdmin: boolean): Promise<Record<string, unknown>>;
    getDriverLedger(query: TEquipmentReportFilterQuery, requesterUserId: string, isAdmin: boolean): Promise<Record<string, unknown>>;
}
