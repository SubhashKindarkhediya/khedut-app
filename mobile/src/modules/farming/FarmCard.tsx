import { ChevronRight, LandPlot, MapPin, Sprout } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import { ScalePressable } from "@/components/ui";
import { COLORS, FONT_SIZES, LAND_TYPE, RADIUS, SPACING } from "@/constants";
import type { IFarm } from "@/types";

interface IFarmCardProps {
    farm: IFarm;
    activeCropCount?: number;
    isClosedInYear?: boolean;
    onPress: () => void;
}

const LAND_BADGE_COLORS: Record<LAND_TYPE, { bg: string; text: string }> = {
    [LAND_TYPE.OWN]: { bg: COLORS.primaryTint, text: COLORS.primary },
    [LAND_TYPE.LEASED]: { bg: COLORS.accentTint, text: COLORS.warning },
    [LAND_TYPE.SHARECROP]: { bg: COLORS.infoBlueTint, text: COLORS.infoBlue },
};

export const FarmCard = ({ farm, activeCropCount = 0, isClosedInYear = false, onPress }: IFarmCardProps) => {
    const { t } = useTranslation();
    const badgePalette = LAND_BADGE_COLORS[farm.landType] || LAND_BADGE_COLORS[LAND_TYPE.OWN];
    const formattedArea = `${Number(farm.areaValue)} ${t(`farms.areaUnits.${farm.areaUnit}`)}`;

    return (
        <ScalePressable onPress={onPress} activeScale={0.98}>
            <View style={styles.card}>
                <View style={styles.iconBox}>
                    <LandPlot size={24} color={COLORS.primary} />
                </View>

                <View style={styles.content}>
                    <View style={styles.topRow}>
                        <Text style={styles.name} numberOfLines={1}>
                            {farm.name}
                        </Text>
                        <View style={[styles.badge, { backgroundColor: badgePalette.bg }]}>
                            <Text style={[styles.badgeText, { color: badgePalette.text }]}>{t(`farms.landTypes.${farm.landType}`)}</Text>
                        </View>
                        {isClosedInYear ? (
                            <View style={[styles.badge, { backgroundColor: COLORS.warningTint }]}>
                                <Text style={[styles.badgeText, { color: COLORS.warning }]}>{t("farms.closedBadge")}</Text>
                            </View>
                        ) : null}
                    </View>

                    <View style={styles.metaRow}>
                        <Text style={styles.areaText}>{formattedArea}</Text>
                        {farm.village ? (
                            <View style={styles.locationChip}>
                                <MapPin size={12} color={COLORS.textSecondary} />
                                <Text style={styles.locationText}>{farm.village}</Text>
                            </View>
                        ) : null}
                        {farm.landType === LAND_TYPE.OWN && farm.surveyNo ? <Text style={styles.surveyText}>#{farm.surveyNo}</Text> : null}
                        {activeCropCount > 0 ? (
                            <View style={styles.cropCountChip}>
                                <Sprout size={11} color={COLORS.mintGreen} />
                                <Text style={styles.cropCountText}>{t("crops.activeCount", { count: activeCropCount })}</Text>
                            </View>
                        ) : null}
                    </View>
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
        backgroundColor: COLORS.primaryTint,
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
    name: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.textPrimary,
        flex: 1,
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
        gap: SPACING.md,
    },
    areaText: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.primary,
    },
    locationChip: {
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
    },
    locationText: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
    },
    surveyText: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textMuted,
        fontWeight: "600",
    },
    cropCountChip: {
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
        backgroundColor: COLORS.mintGreenTint,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.sm,
        paddingVertical: 1,
    },
    cropCountText: {
        fontSize: FONT_SIZES.xs - 1,
        fontWeight: "700",
        color: COLORS.mintGreen,
    },
});
