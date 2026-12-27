import { PieChart } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { AppCard } from "@/components/ui";
import { COLORS, FONT_SIZES, RADIUS, SPACING } from "@/constants";
import { ShareReportButton } from "@/modules/reports/ShareReportButton";
import type { IExpenseBreakdownResponse } from "@/types";
import { formatRupees } from "@/utils";

interface IExpenseBreakdownReportTabProps {
    data?: IExpenseBreakdownResponse;
    isLoading: boolean;
    onShare: () => void;
}

const BAR_PALETTE = [COLORS.primary, COLORS.infoBlue, COLORS.accent, COLORS.mintGreen, COLORS.peach, COLORS.danger];

export const ExpenseBreakdownReportTab = ({ data, isLoading, onShare }: IExpenseBreakdownReportTabProps) => {
    const { t } = useTranslation();

    if (isLoading) {
        return (
            <View style={styles.loaderWrap}>
                <ActivityIndicator size="large" color={COLORS.primary} />
            </View>
        );
    }

    const breakdown = data?.breakdown || [];
    const grandTotal = data?.grandTotal ?? 0;

    if (breakdown.length === 0) {
        return (
            <AppCard style={styles.emptyCard}>
                <View style={styles.emptyIcon}>
                    <PieChart size={30} color={COLORS.primary} />
                </View>
                <Text style={styles.emptyTitle}>{t("reports.breakdownEmptyTitle")}</Text>
                <Text style={styles.emptySub}>{t("reports.breakdownEmptySub")}</Text>
            </AppCard>
        );
    }

    return (
        <View style={styles.container}>
            <AppCard style={styles.summaryCard}>
                <View style={styles.summaryRow}>
                    <View>
                        <Text style={styles.summaryLabel}>{t("reports.breakdownTotalLabel")}</Text>
                        <Text style={styles.summaryAmount}>{formatRupees(grandTotal)}</Text>
                    </View>
                    <View style={styles.countBadge}>
                        <Text style={styles.countBadgeText}>{t("reports.breakdownCategoriesCount", { count: breakdown.length })}</Text>
                    </View>
                </View>
            </AppCard>

            <ShareReportButton title={t("reports.shareBtn")} onPress={onShare} />

            {breakdown.map((item, idx) => {
                const barColor = BAR_PALETTE[idx % BAR_PALETTE.length];
                const pctWidth = Math.max(2, Math.min(100, item.percentage));

                return (
                    <AppCard key={item.category} style={styles.catCard}>
                        <View style={styles.catHeader}>
                            <View style={styles.catLeft}>
                                <View style={[styles.colorDot, { backgroundColor: barColor }]} />
                                <View style={styles.catTitleCol}>
                                    <Text style={styles.catTitle} numberOfLines={1}>
                                        {t(`expenses.categories.${item.category}`, { defaultValue: item.category })}
                                    </Text>
                                    <Text style={styles.catSub}>{t("reports.entryCount", { count: item.entryCount })}</Text>
                                </View>
                            </View>

                            <View style={styles.catRight}>
                                <Text style={styles.catAmount}>{formatRupees(item.totalAmount)}</Text>
                                <View style={styles.pctBadge}>
                                    <Text style={styles.pctBadgeText}>{item.percentage}%</Text>
                                </View>
                            </View>
                        </View>

                        <View style={styles.progressTrack}>
                            <View style={[styles.progressFill, { width: `${pctWidth}%`, backgroundColor: barColor }]} />
                        </View>

                        {item.pendingAmount > 0 ? (
                            <View style={styles.paymentMetaRow}>
                                <Text style={styles.paidText}>
                                    {t("reports.paidLabel")}: {formatRupees(item.paidAmount)}
                                </Text>
                                <Text style={styles.pendingText}>
                                    {t("reports.pendingLabel")}: {formatRupees(item.pendingAmount)}
                                </Text>
                            </View>
                        ) : (
                            <Text style={styles.paidText}>{t("reports.fullyPaidTag")}</Text>
                        )}
                    </AppCard>
                );
            })}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        gap: SPACING.md,
    },
    loaderWrap: {
        paddingVertical: SPACING.xxl,
        alignItems: "center",
    },
    emptyCard: {
        alignItems: "center",
        paddingVertical: SPACING.xl,
    },
    emptyIcon: {
        width: 58,
        height: 58,
        borderRadius: RADIUS.xl,
        backgroundColor: COLORS.primaryTint,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: SPACING.md,
    },
    emptyTitle: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
        color: COLORS.textPrimary,
        textAlign: "center",
    },
    emptySub: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.textSecondary,
        textAlign: "center",
        marginTop: SPACING.xs,
    },
    summaryCard: {
        padding: SPACING.md,
        borderTopWidth: 3,
        borderTopColor: COLORS.danger,
    },
    summaryRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    summaryLabel: {
        fontSize: FONT_SIZES.xs + 1,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    summaryAmount: {
        fontSize: FONT_SIZES.xxl,
        fontWeight: "900",
        color: COLORS.danger,
        marginTop: 2,
    },
    countBadge: {
        backgroundColor: COLORS.surfaceMuted,
        paddingHorizontal: SPACING.md,
        paddingVertical: 6,
        borderRadius: RADIUS.pill,
    },
    countBadgeText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    catCard: {
        padding: SPACING.md,
        gap: SPACING.sm,
    },
    catHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: SPACING.sm,
    },
    catLeft: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
    },
    colorDot: {
        width: 10,
        height: 10,
        borderRadius: RADIUS.pill,
    },
    catTitleCol: {
        flex: 1,
        gap: 2,
    },
    catTitle: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    catSub: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        fontWeight: "600",
    },
    catRight: {
        alignItems: "flex-end",
        gap: 3,
    },
    catAmount: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    pctBadge: {
        backgroundColor: COLORS.surfaceMuted,
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: RADIUS.pill,
    },
    pctBadgeText: {
        fontSize: 11,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    progressTrack: {
        height: 8,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.surfaceMuted,
        overflow: "hidden",
    },
    progressFill: {
        height: "100%",
        borderRadius: RADIUS.pill,
    },
    paymentMetaRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        paddingTop: 2,
    },
    paidText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "600",
        color: COLORS.success,
    },
    pendingText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.warning,
    },
});
