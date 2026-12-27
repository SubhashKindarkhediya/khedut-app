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

                <View style={styles.heroIconBox}>
                    <KhetiHisabIcon size={34} />
                </View>

                <Text style={styles.heroTitle}>{title}</Text>
                <Text style={styles.heroDescription}>{description}</Text>

                <View style={styles.heroCtaPill}>
                    <Text style={styles.heroCtaText}>{ctaLabel}</Text>
                    <ArrowRight size={16} color={COLORS.primary} />
                </View>
            </View>
        </ScalePressable>
    );
};

interface IGridModuleCardProps {
    title: string;
    icon: ReactNode;
    iconBgColor: string;
    statusLabel?: string;
    isAvailable?: boolean;
    onPress?: () => void;
}

export const GridModuleCard = ({ title, icon, iconBgColor, statusLabel, isAvailable = false, onPress }: IGridModuleCardProps) => {
    const { t } = useTranslation();
    const badgeLabel = statusLabel || t("common.comingSoon");

    return (
        <ScalePressable onPress={isAvailable ? onPress : undefined} disabled={!isAvailable} activeScale={0.96} style={styles.gridWrapper}>
            <View style={styles.gridCard}>
                <View style={[styles.gridIconBox, { backgroundColor: iconBgColor }]}>{icon}</View>
                <Text style={styles.gridTitle} numberOfLines={1}>
                    {title}
                </Text>
                <View style={[styles.statusBadge, isAvailable ? styles.statusBadgeActive : styles.statusBadgeSoon]}>
                    <Text style={[styles.statusBadgeText, isAvailable ? styles.statusBadgeTextActive : styles.statusBadgeTextSoon]}>{badgeLabel}</Text>
                </View>
            </View>
        </ScalePressable>
    );
};

const styles = StyleSheet.create({
    heroCard: {
        backgroundColor: COLORS.primary,
        borderRadius: RADIUS.xl,
        padding: SPACING.lg,
        overflow: "hidden",
        shadowColor: COLORS.primary,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.24,
        shadowRadius: 12,
        elevation: 5,
    },
    heroDecorCircle: {
        position: "absolute",
        top: -36,
        right: -36,
        width: 150,
        height: 150,
        borderRadius: 999,
        backgroundColor: "rgba(247, 223, 110, 0.09)",
    },
    heroDecorCircleSmall: {
        position: "absolute",
        bottom: -24,
        right: 40,
        width: 72,
        height: 72,
        borderRadius: 999,
        backgroundColor: "rgba(255, 255, 255, 0.05)",
    },
    heroIconBox: {
        width: 44,
        height: 44,
        borderRadius: RADIUS.md,
        backgroundColor: COLORS.background,
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.5)",
        alignItems: "center",
        justifyContent: "center",
        marginBottom: SPACING.sm + 2,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 3,
        elevation: 2,
    },
    heroTitle: {
        fontSize: FONT_SIZES.xl + 2,
        fontWeight: "800",
        color: COLORS.textOnPrimary,
        marginBottom: SPACING.xs,
    },
    heroDescription: {
        fontSize: FONT_SIZES.sm,
        color: "rgba(255, 255, 255, 0.88)",
        lineHeight: 19,
        marginBottom: SPACING.md,
    },
    heroCtaPill: {
        flexDirection: "row",
        alignItems: "center",
        alignSelf: "flex-start",
        gap: SPACING.xs,
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.md + 4,
        paddingVertical: SPACING.sm,
    },
    heroCtaText: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.primary,
    },
    gridWrapper: {
        flex: 1,
    },
    gridCard: {
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.lg,
        padding: SPACING.md + 2,
        borderWidth: 1,
        borderColor: COLORS.border,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.04,
        shadowRadius: 4,
        elevation: 2,
    },
    gridIconBox: {
        width: 44,
        height: 44,
        borderRadius: RADIUS.md,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: SPACING.sm + 2,
    },
    gridTitle: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.textPrimary,
        marginBottom: SPACING.sm,
    },
    statusBadge: {
        alignSelf: "flex-start",
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 3,
    },
    statusBadgeActive: {
        backgroundColor: COLORS.mintGreenTint,
    },
    statusBadgeSoon: {
        backgroundColor: COLORS.accentTint,
    },
    statusBadgeText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
    },
    statusBadgeTextActive: {
        color: COLORS.mintGreen,
    },
    statusBadgeTextSoon: {
        color: COLORS.warning,
    },
});
