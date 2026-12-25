import { COMMON_STATUS } from "../constants";
import type { IContact, IFarm, IFarmYear } from "../types";
import { parseFarmYearStartYear } from "./dateHelper";

export const isFarmClosedInYear = (farm?: Pick<IFarm, "closedFarmYearIds"> | null, farmYearId?: string | null): boolean => {
    if (!farm || !farmYearId || !Array.isArray(farm.closedFarmYearIds)) {
        return false;
    }
    return farm.closedFarmYearIds.includes(farmYearId);
};

export const getOpenFarmsForYear = (farms: IFarm[], farmYearId?: string | null, preserveFarmId?: string | null): IFarm[] => {
    if (!farmYearId) {
        return farms;
    }
    return farms.filter((farm) => farm.id === preserveFarmId || !isFarmClosedInYear(farm, farmYearId));
};

export const getActiveContactsList = (contacts: IContact[], preserveContactId?: string | null): IContact[] => {
    return contacts.filter((c) => c.id === preserveContactId || c.status !== COMMON_STATUS.INACTIVE);
};

export const getPreviousFarmYear = (farmYears: IFarmYear[], currentFarmYear?: IFarmYear | null): IFarmYear | null => {
    if (!currentFarmYear) {
        return null;
    }
    const currentStart = parseFarmYearStartYear(currentFarmYear.label, currentFarmYear.startDate);
    if (currentStart === null) {
        return null;
    }
    let best: IFarmYear | null = null;
    let bestStart = -Infinity;
    for (const fy of farmYears) {
        if (fy.id === currentFarmYear.id) {
            continue;
        }
        const sy = parseFarmYearStartYear(fy.label, fy.startDate);
        if (sy !== null && sy < currentStart && sy > bestStart) {
            best = fy;
            bestStart = sy;
        }
    }
    return best;
};
