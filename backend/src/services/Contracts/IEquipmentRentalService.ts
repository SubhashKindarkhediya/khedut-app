import type { IEquipmentRentalAttributes } from "../../interfaces";
import type { EquipmentRental } from "../../models/psql/equipmentRentalModel";
import type { TEquipmentRentalCreatePayload, TEquipmentRentalUpdatePayload, TFilterReqData } from "../../types";
import type { ISequelizeCommonService, ISequelizeFilterResult } from "./ISequelizeCommonService";

export type TEquipmentRentalFilterReqData = TFilterReqData<IEquipmentRentalAttributes> & {
    startDate?: Date | string;
    endDate?: Date | string;
    includeDetails?: boolean;
};

export interface IEquipmentRentalService extends ISequelizeCommonService<EquipmentRental> {
    getFilter(reqData: TEquipmentRentalFilterReqData): ISequelizeFilterResult<EquipmentRental, IEquipmentRentalAttributes>;
    createRental(payload: TEquipmentRentalCreatePayload, actorUserId: string, isAdmin: boolean): Promise<EquipmentRental>;
    getRentalById(id: string, requesterUserId: string, isAdmin: boolean, includeDetails?: boolean): Promise<EquipmentRental>;
    updateRental(id: string, payload: TEquipmentRentalUpdatePayload, actorUserId: string, isAdmin: boolean): Promise<EquipmentRental | null>;
    deleteRental(id: string, actorUserId: string, isAdmin: boolean): Promise<{ deletedCount: number }>;
}
