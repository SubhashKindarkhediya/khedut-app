import { Sprout, TrendingDown, TrendingUp } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { AppCard } from "@/components/ui";
import { COLORS, FONT_SIZES, RADIUS, SPACING } from "@/constants";
import { ShareReportButton } from "@/modules/reports/ShareReportButton";
import type { ICropProfitLossResponse } from "@/types";
import { formatRupees } from "@/utils";

interface ICropPnlReportTabProps {
    data?: ICropProfitLossResponse;
    isLoading: boolean;
    onShare: () => void;
}

type TPnlViewMode = "PER_CROP" | "BY_TYPE";

export const CropPnlReportTab = ({ data, isLoading, onShare }: ICropPnlReportTabProps) => {
    const { t } = useTranslation();
    const [viewMode, setViewMode] = useState<TPnlViewMode>("PER_CROP");

    if (isLoading) {
        return (
            <View style={styles.loaderWrap}>
                <ActivityIndicator size="large" color={COLORS.primary} />
            </View>
        );
    }

    const perCrop = data?.perCrop || [];
    const grouped = data?.groupedByCropType || [];
    const general = data?.general;
    const totals = data?.overallTotals || { totalExpense: 0, totalIncome: 0, netProfit: 0 };
    const hasGeneral = Boolean(general && (general.expenseCount > 0 || general.incomeCount > 0));
    const isOverallProfit = totals.netProfit >= 0;

    if (perCrop.length === 0 && !hasGeneral) {
        return (
            <AppCard style={styles.emptyCard}>
                <View style={styles.emptyIcon}>
                    <Sprout size={30} color={COLORS.primary} />
                </View>
                <Text style={styles.emptyTitle}>{t("reports.pnlEmptyTitle")}</Text>
                <Text style={styles.emptySub}>{t("reports.pnlEmptySub")}</Text>
            </AppCard>
        );
    }

    return (
        <View style={styles.container}>
            {/* Overall Summary Card */}
            <AppCard style={styles.heroCard}>
                <View style={styles.heroTopRow}>
                    <View>
                        <Text style={styles.heroLabel}>{isOverallProfit ? t("reports.overallProfitLabel") : t("reports.overallLossLabel")}</Text>
                        <Text style={[styles.heroAmount, { color: isOverallProfit ? COLORS.success : COLORS.danger }]}>
                            {formatRupees(Math.abs(totals.netProfit))} {isOverallProfit ? t("reports.profitTag") : t("reports.lossTag")}
                        </Text>
                    </View>
                    <View style={[styles.trendBadge, { backgroundColor: isOverallProfit ? COLORS.successTint : COLORS.dangerTint }]}>
                        {isOverallProfit ? <TrendingUp size={20} color={COLORS.success} /> : <TrendingDown size={20} color={COLORS.danger} />}
                    </View>
                </View>

                <View style={styles.heroStatsRow}>
                    <View style={[styles.statTile, { backgroundColor: COLORS.successTint }]}>
                        <Text style={styles.statLabel}>{t("reports.totalIncomeLabel")}</Text>
                        <Text style={[styles.statValue, { color: COLORS.success }]}>{formatRupees(totals.totalIncome)}</Text>
                    </View>
                    <View style={[styles.statTile, { backgroundColor: COLORS.dangerTint }]}>
                        <Text style={styles.statLabel}>{t("reports.totalExpenseLabel")}</Text>
                        <Text style={[styles.statValue, { color: COLORS.danger }]}>{formatRupees(totals.totalExpense)}</Text>
                    </View>
                </View>
            </AppCard>

            {/* Clear Full-Width Share Button */}
            <ShareReportButton title={t("reports.shareBtn")} onPress={onShare} />

            {/* Toggle: Per Crop vs By Crop Type */}
            {perCrop.length > 0 ? (
                <View style={styles.modeTrack}>
                    <Pressable onPress={() => setViewMode("PER_CROP")} style={[styles.modePill, viewMode === "PER_CROP" && styles.modePillActive]}>
                        <Text style={[styles.modeText, viewMode === "PER_CROP" && styles.modeTextActive]}>{t("reports.modePerCrop")}</Text>
                    </Pressable>
                    <Pressable onPress={() => setViewMode("BY_TYPE")} style={[styles.modePill, viewMode === "BY_TYPE" && styles.modePillActive]}>
                        <Text style={[styles.modeText, viewMode === "BY_TYPE" && styles.modeTextActive]}>{t("reports.modeByCropType")}</Text>
                    </Pressable>
                </View>
            ) : null}

            {/* Crop Cards */}
            {viewMode === "PER_CROP"
                ? perCrop.map((item) => {
                      const isProfit = item.netProfit >= 0;
                      const maxBar = Math.max(item.totalIncome, item.totalExpense, 1);
                      const incWidth = Math.round((item.totalIncome / maxBar) * 100);
                      const expWidth = Math.round((item.totalExpense / maxBar) * 100);
                      const areaUnitLabel = t(`farms.areaUnits.${item.areaUnit}`, { defaultValue: item.areaUnit });
                      const perUnitTag = item.profitPerAreaUnit !== null && item.profitPerAreaUnit >= 0 ? t("reports.profitTag") : t("reports.lossTag");

                      return (
                          <AppCard key={item.cropId} style={styles.itemCard}>
                              <View style={styles.itemHeader}>
                                  <View style={styles.itemTitleCol}>
                                      <Text style={styles.itemTitle} numberOfLines={1}>
                                          {item.cropName}
                                      </Text>
                                      <Text style={styles.itemSub} numberOfLines={1}>
                                          {[item.farmName, `${item.areaValue} ${areaUnitLabel}`, t(`crops.seasons.${item.seasonType}`)].filter(Boolean).join(" • ")}
                                      </Text>
                                  </View>
                                  <View style={[styles.netPill, { backgroundColor: isProfit ? COLORS.successTint : COLORS.dangerTint }]}>
                                      <Text style={[styles.netPillText, { color: isProfit ? COLORS.success : COLORS.danger }]}>
                                          {formatRupees(Math.abs(item.netProfit))} {isProfit ? t("reports.profitTag") : t("reports.lossTag")}
                                      </Text>
                                  </View>
                              </View>

                              <View style={styles.barsBlock}>
                                  <View style={styles.barRow}>
                                      <Text style={styles.barLabel}>{t("reports.totalIncomeLabel")}</Text>
                                      <View style={styles.barTrack}>
                                          <View style={[styles.barFill, { width: `${incWidth}%`, backgroundColor: COLORS.success }]} />
                                      </View>
                                      <Text style={[styles.barValue, { color: COLORS.success }]}>{formatRupees(item.totalIncome)}</Text>
                                  </View>
                                  <View style={styles.barRow}>
                                      <Text style={styles.barLabel}>{t("reports.totalExpenseLabel")}</Text>
                                      <View style={styles.barTrack}>
                                          <View style={[styles.barFill, { width: `${expWidth}%`, backgroundColor: COLORS.danger }]} />
                                      </View>
                                      <Text style={[styles.barValue, { color: COLORS.danger }]}>{formatRupees(item.totalExpense)}</Text>
                                  </View>
                              </View>

                              {item.profitPerAreaUnit !== null || item.pendingIncome > 0 || item.pendingExpense > 0 ? (
                                  <View style={styles.perUnitFooter}>
                                      {item.profitPerAreaUnit !== null ? (
                                          <Text style={styles.perUnitText}>
                                              {t("reports.perUnitProfit", {
                                                  unit: areaUnitLabel,
                                                  tag: perUnitTag,
                                                  amount: formatRupees(Math.abs(item.profitPerAreaUnit)),
                                              })}
                                          </Text>
                                      ) : null}
                                      {item.pendingIncome > 0 ? (
                                          <Text style={[styles.pendingHintText, { color: COLORS.success }]}>{t("reports.pendingIncomeLine", { amount: formatRupees(item.pendingIncome) })}</Text>
                                      ) : null}
                                      {item.pendingExpense > 0 ? (
                                          <Text style={[styles.pendingHintText, { color: COLORS.warning }]}>{t("reports.pendingExpenseLine", { amount: formatRupees(item.pendingExpense) })}</Text>
                                      ) : null}
                                  </View>
                              ) : null}
                          </AppCard>
                      );
                  })
                : grouped.map((g) => {
                      const isProfit = g.netProfit >= 0;
                      const areaText = g.totalArea !== null ? `${g.totalArea} ${t(`farms.areaUnits.${g.areaUnit}`, { defaultValue: g.areaUnit })}` : null;
                      const subtitleParts = [t("reports.cropsCountTag", { count: g.cropsCount }), areaText, g.farms.join(", ")].filter(Boolean);

                      return (
                          <AppCard key={g.groupKey} style={styles.itemCard}>
                              <View style={styles.itemHeader}>
                                  <View style={styles.itemTitleCol}>
                                      <Text style={styles.itemTitle} numberOfLines={1}>
                                          {g.cropName}
                                      </Text>
                                      <Text style={styles.itemSub} numberOfLines={2}>
                                          {subtitleParts.join(" • ")}
                                      </Text>
                                  </View>
                                  <View style={[styles.netPill, { backgroundColor: isProfit ? COLORS.successTint : COLORS.dangerTint }]}>
                                      <Text style={[styles.netPillText, { color: isProfit ? COLORS.success : COLORS.danger }]}>
                                          {formatRupees(Math.abs(g.netProfit))} {isProfit ? t("reports.profitTag") : t("reports.lossTag")}
                                      </Text>
                                  </View>
                              </View>

                              <View style={styles.groupedNumbersRow}>
                                  <View style={styles.groupedNumCol}>
                                      <Text style={styles.groupedNumLabel}>{t("reports.totalIncomeLabel")}</Text>
                                      <Text style={[styles.groupedNumVal, { color: COLORS.success }]}>{formatRupees(g.totalIncome)}</Text>
                                  </View>
                                  <View style={styles.groupedNumCol}>
                                      <Text style={styles.groupedNumLabel}>{t("reports.totalExpenseLabel")}</Text>
                                      <Text style={[styles.groupedNumVal, { color: COLORS.danger }]}>{formatRupees(g.totalExpense)}</Text>
                                  </View>
                              </View>
                          </AppCard>
                      );
                  })}

            {/* General / Unallocated Summary */}
            {hasGeneral && general ? (
                <AppCard style={styles.generalCard}>
                    <View style={styles.itemHeader}>
                        <View style={styles.itemTitleCol}>
                            <Text style={styles.generalTitle}>{t("reports.generalTitle")}</Text>
                            <Text style={styles.itemSub}>{t("reports.generalSub", { expCount: general.expenseCount, incCount: general.incomeCount })}</Text>
                        </View>
                        <Text style={[styles.netPillText, { color: general.netProfit >= 0 ? COLORS.success : COLORS.danger }]}>
                            {formatRupees(Math.abs(general.netProfit))} {general.netProfit >= 0 ? t("reports.profitTag") : t("reports.lossTag")}
                        </Text>
                    </View>
                    <View style={styles.groupedNumbersRow}>
                        <View style={styles.groupedNumCol}>
                            <Text style={styles.groupedNumLabel}>{t("reports.totalIncomeLabel")}</Text>
                            <Text style={[styles.groupedNumVal, { color: COLORS.success }]}>{formatRupees(general.totalIncome)}</Text>
                        </View>
                        <View style={styles.groupedNumCol}>
                            <Text style={styles.groupedNumLabel}>{t("reports.totalExpenseLabel")}</Text>
                            <Text style={[styles.groupedNumVal, { color: COLORS.danger }]}>{formatRupees(general.totalExpense)}</Text>
                        </View>
                    </View>
                </AppCard>
            ) : null}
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
    heroCard: {
        padding: SPACING.md,
        borderTopWidth: 3,
        borderTopColor: COLORS.primary,
    },
    heroTopRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: SPACING.md,
    },
    heroLabel: {
        fontSize: FONT_SIZES.xs + 1,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    heroAmount: {
        fontSize: FONT_SIZES.xl + 2,
        fontWeight: "900",
        marginTop: 2,
    },
    trendBadge: {
        width: 42,
        height: 42,
        borderRadius: RADIUS.pill,
        alignItems: "center",
        justifyContent: "center",
    },
    heroStatsRow: {
        flexDirection: "row",
        gap: SPACING.sm,
    },
    statTile: {
        flex: 1,
        borderRadius: RADIUS.md,
        padding: SPACING.sm + 2,
        gap: 2,
    },
    statLabel: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    statValue: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
    },
    modeTrack: {
        flexDirection: "row",
        backgroundColor: COLORS.surfaceMuted,
        borderRadius: RADIUS.md,
        padding: 4,
        gap: 4,
    },
    modePill: {
        flex: 1,
        paddingVertical: 8,
        borderRadius: RADIUS.sm,
        alignItems: "center",
    },
    modePillActive: {
        backgroundColor: COLORS.surface,
        elevation: 1,
    },
    modeText: {
        fontSize: FONT_SIZES.xs + 1,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    modeTextActive: {
        color: COLORS.primary,
    },
    itemCard: {
        padding: SPACING.md,
    },
    itemHeader: {
        flexDirection: "row",
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: SPACING.sm,
    },
    itemTitleCol: {
        flex: 1,
        gap: 2,
    },
    itemTitle: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    itemSub: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        fontWeight: "500",
    },
    netPill: {
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 4,
        borderRadius: RADIUS.pill,
    },
    netPillText: {
        fontSize: FONT_SIZES.xs + 1,
        fontWeight: "800",
    },
    barsBlock: {
        marginTop: SPACING.md,
        gap: SPACING.xs + 2,
    },
    barRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
    },
    barLabel: {
        width: 64,
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        fontWeight: "600",
    },
    barTrack: {
        flex: 1,
        height: 8,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.surfaceMuted,
        overflow: "hidden",
    },
    barFill: {
        height: "100%",
        borderRadius: RADIUS.pill,
    },
    barValue: {
        minWidth: 78,
        textAlign: "right",
        fontSize: FONT_SIZES.xs + 1,
        fontWeight: "700",
    },
    perUnitFooter: {
        marginTop: SPACING.sm,
        paddingTop: SPACING.xs + 2,
        borderTopWidth: 1,
        borderTopColor: COLORS.surfaceMuted,
        gap: 3,
    },
    perUnitText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.primary,
    },
    pendingHintText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
    },
    groupedNumbersRow: {
        flexDirection: "row",
        marginTop: SPACING.md,
        paddingTop: SPACING.sm,
        borderTopWidth: 1,
        borderTopColor: COLORS.surfaceMuted,
        gap: SPACING.md,
    },
    groupedNumCol: {
        flex: 1,
        gap: 2,
    },
    groupedNumLabel: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        fontWeight: "600",
    },
    groupedNumVal: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
    },
    generalCard: {
        padding: SPACING.md,
        backgroundColor: "#FAF8F4",
    },
    generalTitle: {
        fontSize: FONT_SIZES.sm + 1,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
});
