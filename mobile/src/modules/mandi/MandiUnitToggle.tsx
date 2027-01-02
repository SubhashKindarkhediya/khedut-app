import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { Pressable, Share, StyleSheet, Text, View } from "react-native";
import { COLORS, MANDI_PRICE_UNIT, RADIUS, SPACING } from "@/constants";
import type { IMandiPriceListItem, IMandiYardSummary } from "@/types";
import { formatDisplayDate, formatRupees } from "@/utils";

interface IMandiUnitToggleProps {
    unit: MANDI_PRICE_UNIT;
    onChange: (nextUnit: MANDI_PRICE_UNIT) => void;
    compact?: boolean;
    fullWidth?: boolean;
}

export const MandiUnitToggle = ({ unit, onChange, compact = false, fullWidth = false }: IMandiUnitToggleProps) => {
    const { t } = useTranslation();
    const { MAN, QUINTAL } = MANDI_PRICE_UNIT;
    return (
        <View style={[styles.track, compact && styles.trackCompact, fullWidth && styles.trackFullWidth]}>
            <Pressable onPress={() => onChange(MAN)} style={[styles.pill, compact && styles.pillCompact, fullWidth && styles.pillFullWidth, unit === MAN && styles.pillActive]} hitSlop={4}>
                <Text style={[styles.pillText, compact && styles.pillTextCompact, fullWidth && styles.pillTextFullWidth, unit === MAN && styles.pillTextActive]} numberOfLines={1}>
                    {t("mandi.unitManShort")}
                </Text>
            </Pressable>
            <Pressable onPress={() => onChange(QUINTAL)} style={[styles.pill, compact && styles.pillCompact, fullWidth && styles.pillFullWidth, unit === QUINTAL && styles.pillActive]} hitSlop={4}>
                <Text style={[styles.pillText, compact && styles.pillTextCompact, fullWidth && styles.pillTextFullWidth, unit === QUINTAL && styles.pillTextActive]} numberOfLines={1}>
                    {compact ? t("mandi.unitQuintalShort").split(" ")[0] : t("mandi.unitQuintalShort")}
                </Text>
            </Pressable>
        </View>
    );
};

export const shareMandiPriceRecord = async (t: TFunction, item: IMandiPriceListItem): Promise<void> => {
    const yardDisplay = item.yardNameGujarati ? `${item.yardNameGujarati} (${item.yardName})` : item.yardName;
    const commodityDisplay = item.commodityNameGujarati ? `${item.commodityNameGujarati} (${item.commodityName})` : item.commodityName;
    const unitDisplay = item.prices.unitLabelGujarati;
    const dateDisplay = formatDisplayDate(item.arrivalDate);

    const message = t("mandi.shareMessage", {
        yard: yardDisplay,
        commodity: commodityDisplay,
        variety: item.variety,
        grade: item.grade,
        modalPrice: formatRupees(item.prices.modalPrice),
        minPrice: formatRupees(item.prices.minPrice),
        maxPrice: formatRupees(item.prices.maxPrice),
        unit: unitDisplay,
        date: dateDisplay,
        source: item.attribution,
    });

    await Share.share({ message });
};

const getVisibleCharLength = (text: string): number => text.replace(/[\u0A81-\u0A83\u0ABC\u0ABE-\u0ACD\u0AE2\u0AE3]/g, "").length;

const padDisplayRight = (text: string, width: number): string => {
    let trimmed = text.trim();
    if (getVisibleCharLength(trimmed) > width) {
        while (trimmed.length > 1 && getVisibleCharLength(trimmed) > width - 1) {
            trimmed = trimmed.slice(0, -1);
        }
        trimmed = `${trimmed.trimEnd()}…`;
    }
    const pad = Math.max(0, width - getVisibleCharLength(trimmed));
    return `${trimmed}${" ".repeat(pad)}`;
};

const formatCompactPrice = (value: number): string => {
    const rounded = Math.round(value * 100) / 100;
    const numStr = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
    return `₹${numStr}`;
};

export const shareMandiYardPrices = async (
    t: TFunction,
    params: {
        yard: IMandiYardSummary;
        records: IMandiPriceListItem[];
        latestArrivalDate?: string | null;
        unitLabelGujarati: string;
        onlyMyCrops?: boolean;
        attribution?: string;
    },
): Promise<void> => {
    const { yard, records, latestArrivalDate, unitLabelGujarati, onlyMyCrops = false, attribution } = params;
    if (records.length === 0) {
        return;
    }

    const yardDisplay = yard.nameGujarati && yard.nameGujarati !== yard.name ? `${yard.nameGujarati} (${yard.name})` : yard.nameGujarati || yard.name;
    const districtDisplay = yard.districtGujarati && yard.districtGujarati !== yard.district ? `${yard.districtGujarati} (${yard.district})` : yard.districtGujarati || yard.district;
    const arrivalIso = latestArrivalDate || records[0].arrivalDate;
    const dateDisplay = formatDisplayDate(arrivalIso);

    const cropCounts = new Map<string, number>();
    for (const r of records) {
        const baseName = r.commodityNameGujarati || r.commodityName;
        cropCounts.set(baseName, (cropCounts.get(baseName) ?? 0) + 1);
    }

    const CROP_W = 13;
    const PRICE_W = 6;
    const headerRow = `${padDisplayRight(t("mandi.yardShareColCrop"), CROP_W)} | ${padDisplayRight(t("mandi.yardShareColMin"), PRICE_W)} | ${padDisplayRight(t("mandi.yardShareColMax"), PRICE_W)} | ${t("mandi.yardShareColAvg")}`;
    const dividerRow = `${"-".repeat(CROP_W)}-+-${"-".repeat(PRICE_W)}-+-${"-".repeat(PRICE_W)}-+-------`;

    const tableRows = records.map((r) => {
        const baseName = r.commodityNameGujarati || r.commodityName;
        const hasMultipleVarieties = (cropCounts.get(baseName) ?? 0) > 1;
        const rawLabel = hasMultipleVarieties && r.variety && r.variety !== "Other" ? `${baseName} (${r.variety})` : baseName;
        const minStr = formatCompactPrice(r.prices.minPrice).padEnd(PRICE_W);
        const maxStr = formatCompactPrice(r.prices.maxPrice).padEnd(PRICE_W);
        const avgStr = formatCompactPrice(r.prices.modalPrice);
        return `${padDisplayRight(rawLabel, CROP_W)} | ${minStr} | ${maxStr} | ${avgStr}`;
    });

    const lines = [
        t("mandi.yardShareHeader", { yard: yardDisplay }),
        t("mandi.yardShareDistrict", { district: districtDisplay }),
        t("mandi.yardShareMeta", { date: dateDisplay, unit: unitLabelGujarati }),
        onlyMyCrops ? t("mandi.yardShareMyCropsNote", { count: records.length, unit: unitLabelGujarati }) : t("mandi.yardShareCountNote", { count: records.length, unit: unitLabelGujarati }),
        "",
        "```",
        headerRow,
        dividerRow,
        ...tableRows,
        "```",
        `_${attribution || records[0].attribution}_`,
        `📲 ${t("common.brandName")}`,
    ];

    await Share.share({ message: lines.join("\n") });
};

const styles = StyleSheet.create({
    track: {
        flexDirection: "row",
        backgroundColor: COLORS.surfaceMuted,
        borderRadius: RADIUS.pill,
        padding: 3,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    trackCompact: {
        padding: 2,
    },
    trackFullWidth: {
        width: "100%",
        borderRadius: RADIUS.md + 2,
        padding: 3,
    },
    pill: {
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 5,
        borderRadius: RADIUS.pill,
        alignItems: "center",
        justifyContent: "center",
    },
    pillCompact: {
        paddingHorizontal: 8,
        paddingVertical: 4,
    },
    pillFullWidth: {
        flex: 1,
        paddingVertical: 7,
        borderRadius: RADIUS.md,
    },
    pillActive: {
        backgroundColor: COLORS.surface,
        shadowColor: "#1F2937",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.08,
        shadowRadius: 2,
        elevation: 2,
    },
    pillText: {
        fontSize: 11.5,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    pillTextCompact: {
        fontSize: 11,
    },
    pillTextFullWidth: {
        fontSize: 12.5,
    },
    pillTextActive: {
        color: COLORS.warning,
        fontWeight: "800",
    },
});
