export type TEquipmentReportFilterQuery = {
    userId?: string;
    farmYearId?: string | null;
    equipmentId?: string;
    partyContactId?: string;
    driverContactId?: string;
    startDate?: Date | string;
    endDate?: Date | string;
};
