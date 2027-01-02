import type { IMandiCommoditySummary, IMandiYardSummary } from "@/types";

/**
 * Normalizes Gujarati, Hindi, Hinglish/Gujlish, and English text so user searches match
 * regardless of minor vowel length or anusvara differences (e.g. જીરું / જીરુ / jiru / jeera).
 */
export const normalizeMandiSearchText = (value?: string | null): string => {
    return String(value ?? "")
        .trim()
        .toLowerCase()
        .replace(/[\u0A82\u0A81\u0902\u0901]/g, "")
        .replace(/\u0A8A/g, "\u0A89") // ઊ -> ઉ
        .replace(/\u0A88/g, "\u0A87") // ઈ -> ઇ
        .replace(/\u0AC2/g, "\u0AC1") // ૂ -> ુ
        .replace(/\u0AC0/g, "\u0ABF") // ી -> િ
        .replace(/\u0942/g, "\u0941") // Hindi ू -> ु
        .replace(/\u0940/g, "\u093F") // Hindi ी -> ि
        .replace(/\s+/g, " ");
};

export const matchesMandiQuery = (rawQuery: string, candidateFields: Array<string | null | undefined | string[]>): boolean => {
    const normalizedQuery = normalizeMandiSearchText(rawQuery);
    if (!normalizedQuery) {
        return true;
    }

    const tokens = normalizedQuery.split(" ").filter(Boolean);
    const haystackParts: string[] = [];

    for (const field of candidateFields) {
        if (!field) {
            continue;
        }
        if (Array.isArray(field)) {
            for (const sub of field) {
                if (sub) {
                    haystackParts.push(normalizeMandiSearchText(sub));
                }
            }
        } else {
            haystackParts.push(normalizeMandiSearchText(field));
        }
    }

    const combined = haystackParts.join(" ");
    return tokens.every((token) => combined.includes(token));
};

export const sortMandiYards = (list: IMandiYardSummary[]): IMandiYardSummary[] =>
    [...list].sort(
        (a, b) =>
            Number(b.isFavorite) - Number(a.isFavorite) ||
            Number(b.isHighlightYard) - Number(a.isHighlightYard) ||
            Number(b.isMyDistrict) - Number(a.isMyDistrict) ||
            Number(b.isNearbyDistrict) - Number(a.isNearbyDistrict) ||
            b.commoditiesCount - a.commoditiesCount ||
            a.name.localeCompare(b.name),
    );

export const sortMandiCommodities = (list: IMandiCommoditySummary[]): IMandiCommoditySummary[] =>
    [...list].sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite) || Number(b.isMyCrop) - Number(a.isMyCrop) || a.name.localeCompare(b.name));
