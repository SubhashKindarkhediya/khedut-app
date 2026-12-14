export interface IFarmYearOption {
    label: string;
    startDate: string;
    isCurrentDefault: boolean;
}

/**
 * Suggests the default Indian agricultural year label and start date
 * based on the current calendar month (defaults to May 1 / Akha Teej cycle).
 */
export const getSuggestedFarmYear = (startMonth = 5): { label: string; startDate: string } => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1; // 1-12

    const startYear = month >= startMonth ? year : year - 1;
    const endYearShort = String(startYear + 1).slice(-2);
    const paddedMonth = String(startMonth).padStart(2, "0");

    return {
        label: `${startYear}-${endYearShort}`,
        startDate: `${startYear}-${paddedMonth}-01`,
    };
};

/**
 * Builds selectable agricultural year options around the current farm year
 * so the user picks cleanly from a list rather than typing free text.
 */
export const getFarmYearOptions = (startMonth = 5): IFarmYearOption[] => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const currentStartYear = month >= startMonth ? year : year - 1;
    const paddedMonth = String(startMonth).padStart(2, "0");

    const offsets = [-2, -1, 0, 1];
    return offsets.map((offset) => {
        const startYear = currentStartYear + offset;
        const endYearShort = String(startYear + 1).slice(-2);
        return {
            label: `${startYear}-${endYearShort}`,
            startDate: `${startYear}-${paddedMonth}-01`,
            isCurrentDefault: offset === 0,
        };
    });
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
