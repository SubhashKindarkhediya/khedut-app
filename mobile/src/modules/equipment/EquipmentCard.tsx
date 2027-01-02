import { ChevronRight, Tractor } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import { ScalePressable } from "@/components/ui";
import { COLORS, COMMON_STATUS, FONT_SIZES, RADIUS, SPACING } from "@/constants";
import type { IByEquipmentReportItem, IEquipment } from "@/types";
import { formatRupees } from "@/utils";

interface IEquipmentCardProps {
    equipment: IEquipment;
    stats?: IByEquipmentReportItem;
    onPress: () => void;
}

export const EquipmentCard = ({ equipment, stats, onPress }: IEquipmentCardProps) => {
    const { t } = useTranslation();
    const isActive = equipment.status === COMMON_STATUS.ACTIVE;
    const netProfit = stats ? stats.netProfit : 0;
    const isProfit = netProfit >= 0;

    return (
        <ScalePressable onPress={onPress} contentStyle={styles.card}>
            <View style={styles.topRow}>
                <View style={styles.iconBox}>
                    <Tractor size={20} color={COLORS.equipmentPrimary} />
                </View>

                <View style={styles.infoCol}>
                    <View style={styles.titleRow}>
                        <Text style={styles.name} numberOfLines={1}>
                            {equipment.name}
                        </Text>
                        <View style={[styles.statusBadge, { backgroundColor: isActive ? COLORS.successTint : COLORS.surfaceMuted }]}>
                            <Text style={[styles.statusText, { color: isActive ? COLORS.success : COLORS.textSecondary }]}>
                                {isActive ? t("equipment.activeStatus") : t("equipment.inactiveStatus")}
                            </Text>
                        </View>
                    </View>
                    <Text style={styles.subText} numberOfLines={1}>
                        {t(`equipment.categories.${equipment.category}`)}
                        {equipment.brandModel ? ` • ${equipment.brandModel}` : ""}
                        {stats && stats.totalHoursWorked > 0 ? ` • ${t("equipment.hoursWorked", { hours: stats.totalHoursWorked })}` : ""}
                    </Text>
                </View>

                <ChevronRight size={18} color={COLORS.textMuted} />
            </View>

            {stats ? (
                <View style={styles.metricsStrip}>
                    <View style={styles.metricCol}>
                        <Text style={styles.metricLabel}>{t("equipment.grossIncome")}</Text>
                        <Text style={[styles.metricValue, { color: COLORS.success }]} numberOfLines={1}>
                            {formatRupees(stats.grossIncome)}
                        </Text>
                    </View>
                    <View style={styles.metricDivider} />
                    <View style={styles.metricCol}>
                        <Text style={styles.metricLabel}>{t("equipment.totalExpense")}</Text>
                        <Text style={[styles.metricValue, { color: COLORS.danger }]} numberOfLines={1}>
                            {formatRupees(stats.totalExpense)}
                        </Text>
                    </View>
                    <View style={styles.metricDivider} />
                    <View style={styles.metricCol}>
                        <Text style={styles.metricLabel}>{isProfit ? t("equipment.netProfitLabel") : t("equipment.netLossLabel")}</Text>
                        <Text style={[styles.metricValue, { color: isProfit ? COLORS.equipmentPrimary : COLORS.danger }]} numberOfLines={1}>
                            {formatRupees(isProfit ? netProfit : Math.abs(netProfit))}
                        </Text>
                    </View>
                </View>
            ) : null}
        </ScalePressable>
    );
};

const styles = StyleSheet.create({
    card: {
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.lg,
        borderWidth: 1,
        borderColor: COLORS.border,
        padding: SPACING.md,
        marginBottom: SPACING.sm + 2,
        shadowColor: "#1F2937",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.04,
        shadowRadius: 4,
        elevation: 1,
    },
    topRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm + 2,
    },
    iconBox: {
        width: 42,
        height: 42,
        borderRadius: RADIUS.md,
        backgroundColor: COLORS.equipmentPrimaryTint,
        alignItems: "center",
        justifyContent: "center",
    },
    infoCol: {
        flex: 1,
    },
    titleRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.xs + 2,
    },
    name: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
        color: COLORS.textPrimary,
        flexShrink: 1,
    },
    statusBadge: {
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: RADIUS.pill,
    },
    statusText: {
        fontSize: 10.5,
        fontWeight: "800",
    },
    subText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "600",
        color: COLORS.textSecondary,
        marginTop: 2,
    },
    metricsStrip: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: COLORS.background,
        borderRadius: RADIUS.md,
        paddingVertical: SPACING.xs + 2,
        paddingHorizontal: SPACING.xs,
        marginTop: SPACING.sm + 2,
    },
    metricCol: {
        flex: 1,
        alignItems: "center",
        paddingHorizontal: 4,
    },
    metricDivider: {
        width: 1,
        height: 24,
        backgroundColor: COLORS.border,
    },
    metricLabel: {
        fontSize: 10.5,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    metricValue: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "800",
        marginTop: 1,
    },
});
