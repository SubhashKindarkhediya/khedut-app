import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, Share2, TrendingDown, TrendingUp } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, Share, StyleSheet, Text, View } from "react-native";
import { AppButton, AppCard, ScreenWrapper } from "@/components/ui";
import { COLORS, FONT_SIZES, MANDI_PRICE_UNIT, RADIUS, SPACING, TOUCH_TARGET } from "@/constants";
import { MandiTrendChart } from "@/modules/mandi/MandiTrendChart";
import { MandiUnitToggle } from "@/modules/mandi/MandiUnitToggle";
import { mandiService } from "@/services";
import { formatDisplayDate, formatRupees } from "@/utils";

type TRangeDays = 7 | 30;

export default function MandiPriceHistoryScreen() {
    const { t } = useTranslation();
    const {
        yardId,
        commodityId,
        variety,
        grade,
        unit: paramUnit,
    } = useLocalSearchParams<{
        yardId: string;
        commodityId: string;
        variety?: string;
        grade?: string;
        unit?: string;
    }>();

    const [unit, setUnit] = useState<MANDI_PRICE_UNIT>(paramUnit === MANDI_PRICE_UNIT.QUINTAL ? MANDI_PRICE_UNIT.QUINTAL : MANDI_PRICE_UNIT.MAN);
    const [rangeDays, setRangeDays] = useState<TRangeDays>(7);

    const { data, isLoading, isError, refetch } = useQuery({
        queryKey: ["mandi", "history", yardId, commodityId, variety, grade, unit],
        queryFn: () =>
            mandiService.getPriceHistory({
                yardId,
                commodityId,
                ...(variety ? { variety } : {}),
                ...(grade ? { grade } : {}),
                unit,
            }),
        enabled: Boolean(yardId && commodityId),
        staleTime: 5 * 60_000,
        placeholderData: keepPreviousData,
    });

    const handleUnitChange = (nextUnit: MANDI_PRICE_UNIT) => {
        if (nextUnit === unit) {
            return;
        }
        setUnit(nextUnit);
        void mandiService.updatePreferences({ preferredUnit: nextUnit }).catch(() => {});
    };

    const series = rangeDays === 7 ? data?.sevenDaySeries || [] : data?.thirtyDaySeries || [];
    const avgModal = rangeDays === 7 ? data?.sevenDayAvgModal : data?.thirtyDayAvgModal;
    const isUp = (data?.changeAmount ?? 0) > 0;
    const isDown = (data?.changeAmount ?? 0) < 0;

    const handleShare = () => {
        if (!data?.latest) {
            return;
        }
        const message = t("mandi.shareMessage", {
            yard: data.yard.nameGujarati || data.yard.name,
            commodity: data.commodity.nameGujarati || data.commodity.name,
            variety: data.latest.variety,
            grade: data.latest.grade,
            modalPrice: formatRupees(data.latest.modalPrice),
            minPrice: formatRupees(data.latest.minPrice),
            maxPrice: formatRupees(data.latest.maxPrice),
            unit: data.unitLabelGujarati,
            date: formatDisplayDate(data.latest.arrivalDate),
            source: data.attribution,
        });
        void Share.share({ message });
    };

    return (
        <ScreenWrapper padded={false} scrollable contentContainerStyle={styles.scrollContent}>
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
                    <ArrowLeft size={22} color={COLORS.textPrimary} />
                </Pressable>
                <View style={styles.titleWrap}>
                    <Text style={styles.headerTitle} numberOfLines={1}>
                        {data?.commodity.nameGujarati || data?.commodity.name || t("mandi.historyTitle")}
                    </Text>
                    {data?.yard ? (
                        <Text style={styles.headerSub} numberOfLines={1}>
                            {data.yard.nameGujarati || data.yard.name} • {data.variety || "-"} ({data.grade || "-"})
                        </Text>
                    ) : null}
                </View>

                {data?.latest ? (
                    <Pressable onPress={handleShare} style={styles.shareIconBtn} hitSlop={8}>
                        <Share2 size={17} color={COLORS.success} />
                    </Pressable>
                ) : null}
            </View>

            {isLoading ? (
                <View style={styles.centerBox}>
                    <ActivityIndicator size="large" color={COLORS.warning} />
                </View>
            ) : isError || !data ? (
                <View style={styles.padWrap}>
                    <AppCard style={styles.emptyCard}>
                        <Text style={styles.emptyTitle}>{t("mandi.errorLoadTitle")}</Text>
                        <Text style={styles.emptySub}>{t("mandi.errorLoadSub")}</Text>
                        <AppButton title={t("common.retry")} onPress={() => void refetch()} />
                    </AppCard>
                </View>
            ) : (
                <View style={styles.body}>
                    <View style={styles.filterGroup}>
                        <View style={styles.rangeTrack}>
                            <Pressable onPress={() => setRangeDays(7)} style={[styles.rangeTab, rangeDays === 7 && styles.rangeTabActive]}>
                                <Text style={[styles.rangeText, rangeDays === 7 && styles.rangeTextActive]}>{t("mandi.range7Days")}</Text>
                            </Pressable>
                            <Pressable onPress={() => setRangeDays(30)} style={[styles.rangeTab, rangeDays === 30 && styles.rangeTabActive]}>
                                <Text style={[styles.rangeText, rangeDays === 30 && styles.rangeTextActive]}>{t("mandi.range30Days")}</Text>
                            </Pressable>
                        </View>

                        <View style={styles.unitRightRow}>
                            <MandiUnitToggle unit={unit} onChange={handleUnitChange} compact />
                        </View>
                    </View>

                    <AppCard style={styles.kpiCard}>
                        <View style={styles.kpiRow}>
                            <View style={styles.kpiCol}>
                                <Text style={styles.kpiLabel}>{t("mandi.latestPriceLabel")}</Text>
                                <Text style={styles.kpiBigValue}>{data.latest ? formatRupees(data.latest.modalPrice) : "-"}</Text>
                                <Text style={styles.kpiUnitNote}>/ {data.unitLabelGujarati}</Text>
                            </View>

                            <View style={styles.kpiDivider} />

                            <View style={styles.kpiCol}>
                                <Text style={styles.kpiLabel}>{t("mandi.previousChangeLabel")}</Text>
                                {data.changeAmount !== null ? (
                                    <View style={styles.changeRow}>
                                        {isUp ? <TrendingUp size={15} color={COLORS.success} /> : isDown ? <TrendingDown size={15} color={COLORS.danger} /> : null}
                                        <Text style={[styles.kpiDeltaValue, isUp ? styles.upText : isDown ? styles.downText : null]}>
                                            {isUp ? "+" : ""}
                                            {formatRupees(data.changeAmount)} ({Math.abs(data.changePercent ?? 0)}%)
                                        </Text>
                                    </View>
                                ) : (
                                    <Text style={styles.noDeltaText}>{t("mandi.insufficientHistoryMsg")}</Text>
                                )}
                                {avgModal !== null && avgModal !== undefined ? (
                                    <Text style={styles.avgNote}>
                                        {rangeDays === 7 ? t("mandi.modalAvg7Label") : t("mandi.modalAvg30Label")}: {formatRupees(avgModal)}
                                    </Text>
                                ) : null}
                            </View>
                        </View>
                    </AppCard>

                    {!data.hasEnoughData || series.length < 2 ? (
                        <AppCard style={styles.emptyCard}>
                            <Text style={styles.emptyTitle}>{data.insufficientDataMessage || t("mandi.insufficientHistoryMsg")}</Text>
                            <Text style={styles.emptySub}>{t("mandi.insufficientHistorySub")}</Text>
                        </AppCard>
                    ) : (
                        <MandiTrendChart series={series} />
                    )}

                    {series.length > 0 ? (
                        <View style={styles.tableCard}>
                            <Text style={styles.tableTitle}>{t("mandi.dayByDayTitle")}</Text>
                            {[...series].reverse().map((pt) => (
                                <View key={pt.arrivalDate} style={styles.tableRow}>
                                    <Text style={styles.tableDate}>{formatDisplayDate(pt.arrivalDate)}</Text>
                                    <Text style={styles.tablePriceMuted}>
                                        {formatRupees(pt.minPrice)} - {formatRupees(pt.maxPrice)}
                                    </Text>
                                    <Text style={styles.tableModalPrice}>{formatRupees(pt.modalPrice)}</Text>
                                </View>
                            ))}
                        </View>
                    ) : null}

                    <Text style={styles.attributionFooter}>{t("mandi.attributionNote")}</Text>
                </View>
            )}
        </ScreenWrapper>
    );
}

const styles = StyleSheet.create({
    scrollContent: {
        paddingBottom: SPACING.xxl,
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: SPACING.md,
        paddingTop: SPACING.sm,
        paddingBottom: SPACING.sm + 2,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.border,
        gap: SPACING.xs + 2,
    },
    backBtn: {
        width: TOUCH_TARGET.smallHeight,
        height: TOUCH_TARGET.smallHeight,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.surface,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    titleWrap: {
        flex: 1,
        gap: 1,
    },
    headerTitle: {
        fontSize: FONT_SIZES.md + 1,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    headerSub: {
        fontSize: 11.5,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    shareIconBtn: {
        width: 34,
        height: 34,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.successTint,
        alignItems: "center",
        justifyContent: "center",
    },
    centerBox: {
        paddingVertical: SPACING.xxl * 2,
        alignItems: "center",
    },
    padWrap: {
        padding: SPACING.lg,
    },
    body: {
        padding: SPACING.md,
        gap: SPACING.md,
    },
    filterGroup: {
        gap: SPACING.sm,
    },
    unitRightRow: {
        flexDirection: "row",
        justifyContent: "flex-end",
    },
    rangeTrack: {
        flexDirection: "row",
        backgroundColor: COLORS.surfaceMuted,
        borderRadius: RADIUS.md,
        padding: 3,
    },
    rangeTab: {
        flex: 1,
        alignItems: "center",
        paddingVertical: 7,
        borderRadius: RADIUS.sm,
    },
    rangeTabActive: {
        backgroundColor: COLORS.surface,
    },
    rangeText: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    rangeTextActive: {
        color: COLORS.warning,
        fontWeight: "800",
    },
    kpiCard: {
        padding: SPACING.md,
    },
    kpiRow: {
        flexDirection: "row",
        alignItems: "center",
    },
    kpiCol: {
        flex: 1,
        gap: 3,
    },
    kpiDivider: {
        width: 1,
        height: 44,
        backgroundColor: COLORS.border,
        marginHorizontal: SPACING.sm + 2,
    },
    kpiLabel: {
        fontSize: 11,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    kpiBigValue: {
        fontSize: FONT_SIZES.xl,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    kpiUnitNote: {
        fontSize: 11,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    changeRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
    },
    kpiDeltaValue: {
        fontSize: 13.5,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    upText: {
        color: COLORS.success,
    },
    downText: {
        color: COLORS.danger,
    },
    noDeltaText: {
        fontSize: 12,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    avgNote: {
        fontSize: 11,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    emptyCard: {
        padding: SPACING.lg,
        alignItems: "center",
        gap: SPACING.xs + 2,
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
    },
    tableCard: {
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.lg,
        borderWidth: 1,
        borderColor: COLORS.border,
        padding: SPACING.md,
        gap: SPACING.xs,
    },
    tableTitle: {
        fontSize: FONT_SIZES.sm + 1,
        fontWeight: "800",
        color: COLORS.textPrimary,
        marginBottom: 4,
    },
    tableRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingVertical: 7,
        borderTopWidth: 1,
        borderTopColor: COLORS.surfaceMuted,
    },
    tableDate: {
        fontSize: 12.5,
        fontWeight: "700",
        color: COLORS.textPrimary,
        flex: 1,
    },
    tablePriceMuted: {
        fontSize: 12,
        fontWeight: "600",
        color: COLORS.textSecondary,
        flex: 1.2,
        textAlign: "center",
    },
    tableModalPrice: {
        fontSize: 13.5,
        fontWeight: "800",
        color: COLORS.warning,
        flex: 0.8,
        textAlign: "right",
    },
    attributionFooter: {
        textAlign: "center",
        fontSize: 11,
        fontWeight: "600",
        color: COLORS.textMuted,
    },
});
