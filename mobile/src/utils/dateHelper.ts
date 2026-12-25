import type { IFarmYear } from "../types";

export interface IFarmYearOption {
    label: string;
    startDate: string;
    startYear: number;
    isCurrentDefault: boolean;
}

export interface IFilterFarmYearSlot {
    startYear: number;
    label: string;
    startDate: string;
    existing?: IFarmYear;
}

export const getFarmYearStartYearFromDate = (dateInput?: string | Date | null, startMonth = 5): number => {
    const parsed = dateInput ? new Date(dateInput) : new Date();
    const date = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    return month >= startMonth ? year : year - 1;
};

export const parseFarmYearStartYear = (label?: string | null, startDate?: string | null): number | null => {
    const labelMatch = /^(\d{4})/.exec(String(label || "").trim());
    if (labelMatch) {
        return Number(labelMatch[1]);
    }
    const dateMatch = /^(\d{4})/.exec(String(startDate || "").trim());
    if (dateMatch) {
        return Number(dateMatch[1]);
    }
    return null;
};

const buildFarmYearMeta = (startYear: number, currentStartYear: number, startMonth = 5): IFarmYearOption => {
    const endYearShort = String(startYear + 1).slice(-2);
    const paddedMonth = String(startMonth).padStart(2, "0");
    return {
        label: `${startYear}-${endYearShort}`,
        startDate: `${startYear}-${paddedMonth}-01`,
        startYear,
        isCurrentDefault: startYear === currentStartYear,
    };
};

/**
 * Suggests the default Indian agricultural year label and start date
 * based on the current calendar month (defaults to May 1 / Akha Teej cycle).
 */
export const getSuggestedFarmYear = (startMonth = 5): { label: string; startDate: string } => {
    const startYear = getFarmYearStartYearFromDate(new Date(), startMonth);
    const meta = buildFarmYearMeta(startYear, startYear, startMonth);
    return {
        label: meta.label,
        startDate: meta.startDate,
    };
};

/**
 * Builds registration/setup agricultural year options around the current farm year:
 * 1 prior year, current year, and 2 future years.
 */
export const getFarmYearOptions = (startMonth = 5): IFarmYearOption[] => {
    const currentStartYear = getFarmYearStartYearFromDate(new Date(), startMonth);
    const offsets = [-1, 0, 1, 2];
    return offsets.map((offset) => buildFarmYearMeta(currentStartYear + offset, currentStartYear, startMonth));
};

/**
 * Builds the ordered list of selectable FarmYears for the header Filter modal:
 * - Includes all backend-returned existing years (pre-join year only if it has entries or is the join year)
 * - In the user's registration year, includes 1 old year (joinStartYear - 1) for optional back-entries
 * - Always includes from joinStartYear through currentStartYear + 2 (2 future years)
 */
export const getFilterFarmYearSlots = ({ existingFarmYears, joinDate, startMonth = 5 }: { existingFarmYears: IFarmYear[]; joinDate?: string | null; startMonth?: number }): IFilterFarmYearSlot[] => {
    const currentStartYear = getFarmYearStartYearFromDate(new Date(), startMonth);
    const joinStartYear = joinDate ? getFarmYearStartYearFromDate(joinDate, startMonth) : currentStartYear;

    const slotMap = new Map<number, IFilterFarmYearSlot>();

    for (const fy of existingFarmYears) {
        const startYear = parseFarmYearStartYear(fy.label, fy.startDate);
        if (startYear !== null) {
            const meta = buildFarmYearMeta(startYear, currentStartYear, startMonth);
            slotMap.set(startYear, {
                startYear,
                label: fy.label.trim() || meta.label,
                startDate: String(fy.startDate || meta.startDate).slice(0, 10),
                existing: fy,
            });
        }
    }

    if (currentStartYear <= joinStartYear) {
        const prevStartYear = joinStartYear - 1;
        if (!slotMap.has(prevStartYear)) {
            const meta = buildFarmYearMeta(prevStartYear, currentStartYear, startMonth);
            slotMap.set(prevStartYear, {
                startYear: prevStartYear,
                label: meta.label,
                startDate: meta.startDate,
            });
        }
    }

    const rangeStart = Math.min(joinStartYear, currentStartYear);
    const rangeEnd = currentStartYear + 2;
    for (let yr = rangeStart; yr <= rangeEnd; yr++) {
        if (!slotMap.has(yr)) {
            const meta = buildFarmYearMeta(yr, currentStartYear, startMonth);
            slotMap.set(yr, {
                startYear: yr,
                label: meta.label,
                startDate: meta.startDate,
            });
        }
    }

    return Array.from(slotMap.values()).sort((a, b) => a.startYear - b.startYear);
};

/**
 * Builds options for the "Activate New Current Year" button (current + 2 future years only).
 */
export const getActivatableFarmYearOptions = ({ existingFarmYears, startMonth = 5 }: { existingFarmYears: IFarmYear[]; startMonth?: number }): IFarmYearOption[] => {
    const currentStartYear = getFarmYearStartYearFromDate(new Date(), startMonth);
    const currentActiveRow = existingFarmYears.find((y) => y.isCurrent);
    const currentActiveLabel = currentActiveRow?.label.trim();

    const candidates = [currentStartYear, currentStartYear + 1, currentStartYear + 2].map((yr) => buildFarmYearMeta(yr, currentStartYear, startMonth));
    return candidates.filter((opt) => opt.label !== currentActiveLabel);
};

export const getTodayIsoDate = (): string => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
};

export const formatDisplayDate = (isoDate?: string | null): string => {
    if (!isoDate) {
        return "";
    }
    const trimmed = String(isoDate).trim().slice(0, 10);
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
    if (match) {
        return `${match[3]}/${match[2]}/${match[1]}`;
    }
    return isoDate;
};

export const formatShortDate = (isoDate?: string | null): string => {
    if (!isoDate) {
        return "";
    }
    const date = new Date(isoDate);
    if (Number.isNaN(date.getTime())) {
        return isoDate;
    }
    return date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

export const getTimeGreetingKey = (): "home.goodMorning" | "home.goodAfternoon" | "home.goodEvening" => {
    const hour = new Date().getHours();
    if (hour < 12) {
        return "home.goodMorning";
    }
    if (hour < 17) {
        return "home.goodAfternoon";
    }
    return "home.goodEvening";
};
