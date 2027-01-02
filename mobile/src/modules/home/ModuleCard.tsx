import { ArrowRight } from "lucide-react-native";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import { ScalePressable } from "@/components/ui";
import { COLORS, FONT_SIZES, RADIUS, SPACING } from "@/constants";
import { KhetiHisabIcon } from "./KhetiHisabIcon";

interface IHeroFarmingCardProps {
    title: string;
    description: string;
    ctaLabel: string;
    onPress: () => void;
}

export const HeroFarmingCard = ({ title, description, ctaLabel, onPress }: IHeroFarmingCardProps) => {
    return (
        <ScalePressable onPress={onPress} activeScale={0.975}>
            <View style={styles.heroCard}>
                <View style={styles.heroDecorCircle} />
                <View style={styles.heroDecorCircleSmall} />

                <View style={styles.heroTopRow}>
                    <View style={styles.heroIconBox}>
                        <KhetiHisabIcon size={30} />
                    </View>
                    <Text style={styles.heroTitle} numberOfLines={1}>
                        {title}
                    </Text>
                </View>

                <Text style={styles.heroDescription}>{description}</Text>

                <View style={styles.heroCtaPill}>
                    <Text style={styles.heroCtaText}>{ctaLabel}</Text>
                    <ArrowRight size={15} color={COLORS.primary} />
                </View>
            </View>
        </ScalePressable>
    );
};

interface IGridModuleCardProps {
    title: string;
    subtitle?: string;
    icon: ReactNode;
    iconBgColor: string;
    statusLabel?: string;
    isAvailable?: boolean;
    accentColor?: string;
    accentTint?: string;
    accentBorder?: string;
    onPress?: () => void;
}

export const GridModuleCard = ({
    title,
    subtitle,
    icon,
    iconBgColor,
    statusLabel,
    isAvailable = false,
    accentColor = COLORS.equipmentPrimary,
    accentTint = COLORS.equipmentPrimaryTint,
    accentBorder = COLORS.equipmentPrimaryBorder,
    onPress,
}: IGridModuleCardProps) => {
    const { t } = useTranslation();
    const badgeLabel = statusLabel || t("common.comingSoon");

    return (
        <ScalePressable onPress={isAvailable ? onPress : undefined} disabled={!isAvailable} activeScale={0.96} style={styles.gridWrapper}>
            <View style={[styles.gridCard, isAvailable ? styles.gridCardAvailable : styles.gridCardUpcoming]}>
                <View style={[styles.gridIconBox, { backgroundColor: iconBgColor }]}>{icon}</View>
                <View style={styles.gridTextWrap}>
                    <Text style={styles.gridTitle} numberOfLines={2}>
                        {title}
                    </Text>
                    {subtitle ? (
                        <Text style={styles.gridSubtitle} numberOfLines={1}>
                            {subtitle}
                        </Text>
                    ) : null}
                </View>
                <View style={[styles.statusBadge, isAvailable ? [styles.statusBadgeActive, { backgroundColor: accentTint, borderColor: accentBorder }] : styles.statusBadgeSoon]}>
                    <Text style={[styles.statusBadgeText, isAvailable ? [styles.statusBadgeTextActive, { color: accentColor }] : styles.statusBadgeTextSoon]}>{badgeLabel}</Text>
                    {isAvailable ? <ArrowRight size={13} color={accentColor} strokeWidth={2.5} /> : null}
                </View>
            </View>
        </ScalePressable>
    );
};

const styles = StyleSheet.create({
    heroCard: {
        backgroundColor: COLORS.primary,
        borderRadius: RADIUS.xl,
        paddingHorizontal: SPACING.md + 4,
        paddingVertical: SPACING.md + 2,
        overflow: "hidden",
        shadowColor: COLORS.primary,
        shadowOffset: { width: 0, height: 5 },
        shadowOpacity: 0.22,
        shadowRadius: 10,
        elevation: 4,
    },
    heroDecorCircle: {
        position: "absolute",
        top: -36,
        right: -36,
        width: 140,
        height: 140,
        borderRadius: 999,
        backgroundColor: "rgba(247, 223, 110, 0.09)",
    },
    heroDecorCircleSmall: {
        position: "absolute",
        bottom: -24,
        right: 40,
        width: 68,
        height: 68,
        borderRadius: 999,
        backgroundColor: "rgba(255, 255, 255, 0.05)",
    },
    heroTopRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm + 2,
        marginBottom: SPACING.xs + 3,
    },
    heroIconBox: {
        width: 40,
        height: 40,
        borderRadius: RADIUS.md,
        backgroundColor: COLORS.background,
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.5)",
        alignItems: "center",
        justifyContent: "center",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 3,
        elevation: 2,
    },
    heroTitle: {
        flex: 1,
        fontSize: FONT_SIZES.xl,
        fontWeight: "800",
        color: COLORS.textOnPrimary,
    },
    heroDescription: {
        fontSize: FONT_SIZES.sm,
        color: "rgba(255, 255, 255, 0.9)",
        lineHeight: 19,
        marginBottom: SPACING.sm + 4,
    },
    heroCtaPill: {
        flexDirection: "row",
        alignItems: "center",
        alignSelf: "flex-start",
        gap: SPACING.xs,
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.md + 2,
        paddingVertical: SPACING.xs + 3,
    },
    heroCtaText: {
        fontSize: FONT_SIZES.sm + 1,
        fontWeight: "700",
        color: COLORS.primary,
    },
    gridWrapper: {
        flex: 1,
    },
    gridCard: {
        flex: 1,
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.lg,
        padding: SPACING.md,
        borderWidth: 1,
        borderColor: COLORS.border,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.04,
        shadowRadius: 4,
        elevation: 2,
    },
    gridCardAvailable: {
        borderColor: "#CBD5E1",
        shadowOpacity: 0.06,
        elevation: 2,
    },
    gridCardUpcoming: {
        backgroundColor: "#FCFBF9",
    },
    gridIconBox: {
        width: 40,
        height: 40,
        borderRadius: RADIUS.md,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: SPACING.sm,
    },
    gridTextWrap: {
        gap: 2,
        marginBottom: SPACING.sm + 2,
    },
    gridTitle: {
        fontSize: 15,
        fontWeight: "800",
        color: COLORS.textPrimary,
        lineHeight: 19,
    },
    gridSubtitle: {
        fontSize: 11.5,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    statusBadge: {
        flexDirection: "row",
        alignItems: "center",
        alignSelf: "flex-start",
        marginTop: "auto",
        gap: 4,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 3.5,
    },
    statusBadgeActive: {
        backgroundColor: COLORS.equipmentPrimaryTint,
        borderWidth: 1,
        borderColor: COLORS.equipmentPrimaryBorder,
        paddingHorizontal: SPACING.sm + 4,
        paddingVertical: 4.5,
    },
    statusBadgeSoon: {
        backgroundColor: COLORS.accentTint,
    },
    statusBadgeText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
    },
    statusBadgeTextActive: {
        color: COLORS.equipmentPrimary,
        fontSize: 12.5,
        fontWeight: "800",
    },
    statusBadgeTextSoon: {
        color: COLORS.warning,
    },
});
