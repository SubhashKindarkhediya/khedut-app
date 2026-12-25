import { ChevronRight, LandPlot, Sprout } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import { ScalePressable } from "@/components/ui";
import { COLORS, CROP_STATUS, FONT_SIZES, RADIUS, SEASON_TYPE, SPACING } from "@/constants";
import type { ICrop } from "@/types";

interface ICropCardProps {
    crop: ICrop;
    farmName?: string;
    onPress: () => void;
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

export const CropCard = ({ crop, farmName, onPress }: ICropCardProps) => {
    const { t } = useTranslation();
    const statusPalette = CROP_STATUS_PALETTE[crop.status] || CROP_STATUS_PALETTE[CROP_STATUS.ACTIVE];
    const displaySeasons = crop.seasons && crop.seasons.length > 0 ? crop.seasons : [crop.seasonType];

    const areaText = crop.areaValue ? `${Number(crop.areaValue)} ${t(`farms.areaUnits.${crop.areaUnit}`)}` : null;

    return (
        <ScalePressable onPress={onPress} activeScale={0.98}>
            <View style={styles.card}>
                <View style={[styles.iconBox, { backgroundColor: statusPalette.bg }]}>
                    <Sprout size={23} color={statusPalette.text} />
                </View>

                <View style={styles.content}>
                    <View style={styles.topRow}>
                        <View style={styles.nameGroup}>
                            <Text style={styles.name} numberOfLines={1}>
                                {crop.cropName}
                            </Text>
                            {crop.variety ? (
                                <Text style={styles.varietyText} numberOfLines={1}>
                                    ({crop.variety})
                                </Text>
                            ) : null}
                        </View>
                        <View style={[styles.badge, { backgroundColor: statusPalette.bg }]}>
                            <Text style={[styles.badgeText, { color: statusPalette.text }]}>{t(`crops.statuses.${crop.status}`)}</Text>
                        </View>
                    </View>

                    <View style={styles.metaRow}>
                        {displaySeasons.map((seasonKey) => {
                            const palette = SEASON_SHORT_PALETTE[seasonKey] || SEASON_SHORT_PALETTE[SEASON_TYPE.KHARIF];
                            return (
                                <View key={seasonKey} style={[styles.seasonPill, { backgroundColor: palette.bg }]}>
                                    <Text style={[styles.seasonText, { color: palette.text }]}>{t(`crops.seasons.${seasonKey}`)}</Text>
                                </View>
                            );
                        })}
                        {crop.isIntercrop ? (
                            <View style={styles.intercropPill}>
                                <Text style={styles.intercropPillText}>{crop.parentCrop?.cropName ? t("crops.intercropWith", { name: crop.parentCrop.cropName }) : t("crops.intercropBadge")}</Text>
                            </View>
                        ) : null}
                        {areaText ? <Text style={styles.areaText}>{areaText}</Text> : null}
                    </View>

                    {farmName ? (
                        <View style={styles.farmRow}>
                            <LandPlot size={12} color={COLORS.textSecondary} />
                            <Text style={styles.farmText} numberOfLines={1}>
                                {farmName}
                            </Text>
                        </View>
                    ) : null}
                </View>

                <ChevronRight size={18} color={COLORS.textMuted} />
            </View>
        </ScalePressable>
    );
};

const styles = StyleSheet.create({
    card: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.lg,
        padding: SPACING.md + 2,
        borderWidth: 1,
        borderColor: COLORS.border,
        marginBottom: SPACING.sm + 2,
        gap: SPACING.md,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.04,
        shadowRadius: 4,
        elevation: 1,
    },
    iconBox: {
        width: 48,
        height: 48,
        borderRadius: RADIUS.md,
        alignItems: "center",
        justifyContent: "center",
    },
    content: {
        flex: 1,
        gap: SPACING.xs,
    },
    topRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: SPACING.sm,
    },
    nameGroup: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.xs,
        flex: 1,
    },
    name: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.textPrimary,
        flexShrink: 1,
    },
    varietyText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "600",
        color: COLORS.textSecondary,
        flexShrink: 1,
    },
    badge: {
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 2,
    },
    badgeText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
    },
    metaRow: {
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: SPACING.sm,
    },
    seasonPill: {
        borderRadius: RADIUS.sm,
        paddingHorizontal: SPACING.sm,
        paddingVertical: 2,
    },
    seasonText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
    },
    intercropPill: {
        borderRadius: RADIUS.sm,
        paddingHorizontal: SPACING.sm,
        paddingVertical: 2,
        backgroundColor: COLORS.accentTint,
    },
    intercropPillText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.warning,
    },
    areaText: {
        fontSize: FONT_SIZES.xs + 1,
        fontWeight: "700",
        color: COLORS.primary,
    },
    farmRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        marginTop: 1,
    },
    farmText: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        fontWeight: "500",
    },
});
