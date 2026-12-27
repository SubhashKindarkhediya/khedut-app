import { Calendar, ChevronRight, LandPlot, RefreshCw, Sprout } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ScalePressable } from "@/components/ui";
import { COLORS, CROP_STATUS, FONT_SIZES, RADIUS, SEASON_TYPE, SPACING } from "@/constants";
import type { ICrop } from "@/types";
import { formatDisplayDate } from "@/utils";

interface ICropCardProps {
    crop: ICrop;
    farmName?: string;
    onPress: () => void;
    onStatusPress?: () => void;
}

const CROP_STATUS_PALETTE: Record<CROP_STATUS, { bg: string; text: string }> = {
    [CROP_STATUS.ACTIVE]: { bg: COLORS.mintGreenTint, text: COLORS.mintGreen },
    [CROP_STATUS.HARVESTED]: { bg: COLORS.accentTint, text: COLORS.warning },
    [CROP_STATUS.CLOSED]: { bg: COLORS.surfaceMuted, text: COLORS.textSecondary },
};

const SEASON_SHORT_PALETTE: Record<SEASON_TYPE, { bg: string; text: string }> = {
    [SEASON_TYPE.KHARIF]: { bg: COLORS.primaryTint, text: COLORS.primary },
    [SEASON_TYPE.RABI]: { bg: COLORS.infoBlueTint, text: COLORS.infoBlue },
    [SEASON_TYPE.SUMMER]: { bg: COLORS.peachTint, text: COLORS.peach },
    [SEASON_TYPE.YEARLONG]: { bg: COLORS.surfaceMuted, text: COLORS.textPrimary },
};

export const CropCard = ({ crop, farmName, onPress, onStatusPress }: ICropCardProps) => {
    const { t } = useTranslation();
    const statusPalette = CROP_STATUS_PALETTE[crop.status] || CROP_STATUS_PALETTE[CROP_STATUS.ACTIVE];
    const displaySeasons = crop.seasons && crop.seasons.length > 0 ? crop.seasons : [crop.seasonType];
    const areaText = crop.areaValue ? `${Number(crop.areaValue)} ${t(`farms.areaUnits.${crop.areaUnit}`)}` : null;

    const formattedSowingDate = crop.sowingDate ? formatDisplayDate(crop.sowingDate) : null;
    const formattedHarvestDate = crop.harvestDate ? formatDisplayDate(crop.harvestDate) : null;

    let displayDateText: string | null = null;
    if (crop.status === CROP_STATUS.ACTIVE) {
        displayDateText = formattedSowingDate ? `${t("crops.sowingShort")}: ${formattedSowingDate}` : null;
    } else if (crop.status === CROP_STATUS.HARVESTED) {
        displayDateText = formattedHarvestDate ? `${t("crops.harvestShort")}: ${formattedHarvestDate}` : null;
    } else {
        displayDateText = formattedHarvestDate ? `${t("crops.harvestShort")}: ${formattedHarvestDate}` : formattedSowingDate ? `${t("crops.sowingShort")}: ${formattedSowingDate}` : null;
    }

    return (
        <ScalePressable onPress={onPress} activeScale={0.985}>
            <View style={styles.card}>
                <View style={styles.mainRow}>
                    <View style={[styles.iconBox, { backgroundColor: statusPalette.bg }]}>
                        <Sprout size={18} color={statusPalette.text} />
                    </View>

                    <View style={styles.content}>
                        <View style={styles.topRow}>
                            <View style={styles.nameSeasonRow}>
                                <Text style={styles.name} numberOfLines={1}>
                                    {crop.cropName}
                                    {crop.variety ? ` (${crop.variety})` : ""}
                                </Text>
                                {displaySeasons.map((seasonKey) => {
                                    const palette = SEASON_SHORT_PALETTE[seasonKey] || SEASON_SHORT_PALETTE[SEASON_TYPE.KHARIF];
                                    return (
                                        <View key={seasonKey} style={[styles.seasonPill, { backgroundColor: palette.bg }]}>
                                            <Text style={[styles.seasonText, { color: palette.text }]}>{t(`crops.seasons.${seasonKey}`)}</Text>
                                        </View>
                                    );
                                })}
                            </View>
                            <ChevronRight size={15} color={COLORS.textMuted} />
                        </View>

                        <View style={styles.metaRow}>
                            {areaText ? <Text style={styles.areaText}>{areaText}</Text> : null}
                            {areaText && farmName ? <Text style={styles.dotSep}>•</Text> : null}
                            {farmName ? (
                                <View style={styles.inlineMetaChip}>
                                    <LandPlot size={11} color={COLORS.textSecondary} />
                                    <Text style={styles.inlineMetaText} numberOfLines={1}>
                                        {farmName}
                                    </Text>
                                </View>
                            ) : null}
                            {crop.isIntercrop ? (
                                <View style={styles.intercropPill}>
                                    <Text style={styles.intercropPillText}>{crop.parentCrop?.cropName ? t("crops.intercropWith", { name: crop.parentCrop.cropName }) : t("crops.intercropBadge")}</Text>
                                </View>
                            ) : null}
                            {displayDateText ? (
                                <>
                                    <Text style={styles.dotSep}>•</Text>
                                    <View style={styles.inlineMetaChip}>
                                        <Calendar size={11} color={COLORS.textSecondary} />
                                        <Text style={styles.inlineMetaText} numberOfLines={1}>
                                            {displayDateText}
                                        </Text>
                                    </View>
                                </>
                            ) : null}
                        </View>
                    </View>
                </View>

                <View style={styles.footerRow}>
                    <View style={[styles.statusBadge, { backgroundColor: statusPalette.bg }]}>
                        <View style={[styles.statusDot, { backgroundColor: statusPalette.text }]} />
                        <Text style={[styles.statusBadgeText, { color: statusPalette.text }]}>{t(`crops.statuses.${crop.status}`)}</Text>
                    </View>

                    {onStatusPress ? (
                        <Pressable
                            onPress={(event) => {
                                event.stopPropagation();
                                onStatusPress();
                            }}
                            style={styles.statusActionBtn}
                            hitSlop={6}
                        >
                            <RefreshCw size={11} color={COLORS.primary} />
                            <Text style={styles.statusActionBtnText}>{t("crops.changeStatusBtn")}</Text>
                            <ChevronRight size={11} color={COLORS.primary} />
                        </Pressable>
                    ) : null}
                </View>
            </View>
        </ScalePressable>
    );
};

const styles = StyleSheet.create({
    card: {
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.md + 2,
        paddingHorizontal: SPACING.md - 2,
        paddingVertical: SPACING.sm + 1,
        borderWidth: 1,
        borderColor: COLORS.border,
        marginBottom: SPACING.xs + 3,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.03,
        shadowRadius: 2,
        elevation: 1,
    },
    mainRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm + 2,
    },
    iconBox: {
        width: 36,
        height: 36,
        borderRadius: RADIUS.sm + 2,
        alignItems: "center",
        justifyContent: "center",
    },
    content: {
        flex: 1,
        gap: 3,
    },
    topRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: SPACING.xs,
    },
    nameSeasonRow: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 5,
    },
    name: {
        fontSize: FONT_SIZES.md - 1,
        fontWeight: "800",
        color: COLORS.textPrimary,
        flexShrink: 1,
    },
    seasonPill: {
        borderRadius: RADIUS.sm,
        paddingHorizontal: 5,
        paddingVertical: 1,
    },
    seasonText: {
        fontSize: 10.5,
        fontWeight: "700",
    },
    metaRow: {
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 5,
    },
    areaText: {
        fontSize: 11.5,
        fontWeight: "700",
        color: COLORS.primary,
    },
    dotSep: {
        fontSize: 11,
        color: COLORS.textMuted,
    },
    inlineMetaChip: {
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
        flexShrink: 1,
    },
    inlineMetaText: {
        fontSize: 11.5,
        color: COLORS.textSecondary,
        fontWeight: "600",
    },
    intercropPill: {
        borderRadius: RADIUS.sm,
        paddingHorizontal: 5,
        paddingVertical: 1,
        backgroundColor: COLORS.accentTint,
    },
    intercropPillText: {
        fontSize: 10.5,
        fontWeight: "700",
        color: COLORS.warning,
    },
    footerRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: SPACING.sm,
        marginTop: SPACING.xs + 2,
        paddingTop: SPACING.xs + 2,
        borderTopWidth: 1,
        borderTopColor: COLORS.surfaceMuted,
    },
    statusBadge: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.sm,
        paddingVertical: 2,
    },
    statusDot: {
        width: 6,
        height: 6,
        borderRadius: RADIUS.pill,
    },
    statusBadgeText: {
        fontSize: 11,
        fontWeight: "700",
    },
    statusActionBtn: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 4,
        backgroundColor: COLORS.primaryTint,
        borderWidth: 1,
        borderColor: COLORS.primary,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 3.5,
    },
    statusActionBtnText: {
        fontSize: 11,
        fontWeight: "800",
        color: COLORS.primary,
    },
});
