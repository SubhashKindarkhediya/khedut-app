import { Calendar, ChevronRight, MapPin, Share2, TrendingDown, TrendingUp } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ScalePressable } from "@/components/ui";
import { COLORS, FONT_SIZES, RADIUS, SPACING } from "@/constants";
import type { IMandiPriceListItem } from "@/types";
import { formatDisplayDate, formatRupees } from "@/utils";

interface IMandiPriceCardProps {
    item: IMandiPriceListItem;
    primaryMode: "commodity" | "yard";
    hideFallbackBadge?: boolean;
    onPress: () => void;
    onShare: () => void;
}

export const MandiPriceCard = ({ item, primaryMode, hideFallbackBadge = false, onPress, onShare }: IMandiPriceCardProps) => {
    const { t } = useTranslation();

    const titleText = primaryMode === "commodity" ? item.commodityNameGujarati || item.commodityName : item.yardNameGujarati || item.yardName;
    const subTitleText =
        primaryMode === "commodity"
            ? item.commodityNameGujarati
                ? item.commodityName
                : null
            : [item.districtGujarati || item.district, item.yardNameGujarati ? item.yardName : null].filter(Boolean).join(" • ");

    const hasChange = item.priceChange !== null && item.priceChange !== 0;
    const isUp = (item.priceChange ?? 0) > 0;

    return (
        <ScalePressable onPress={onPress} activeScale={0.985} contentStyle={styles.card}>
            <View style={styles.topRow}>
                <View style={styles.titleCol}>
                    <Text style={styles.title} numberOfLines={1}>
                        {titleText}
                    </Text>
                    {subTitleText ? (
                        <View style={styles.subRow}>
                            {primaryMode === "yard" ? <MapPin size={11} color={COLORS.textMuted} /> : null}
                            <Text style={styles.subText} numberOfLines={1}>
                                {subTitleText}
                            </Text>
                        </View>
                    ) : null}

                    <View style={styles.badgeRow}>
                        <View style={styles.varietyPill}>
                            <Text style={styles.varietyText} numberOfLines={1}>
                                {item.variety} • {item.grade}
                            </Text>
                        </View>

                        {item.isTodayPrice || !hideFallbackBadge ? (
                            <View style={[styles.datePill, !item.isTodayPrice && styles.datePillFallback]}>
                                <Calendar size={10} color={item.isTodayPrice ? COLORS.success : COLORS.warning} />
                                <Text style={[styles.datePillText, !item.isTodayPrice && styles.datePillTextFallback]}>
                                    {item.isTodayPrice ? formatDisplayDate(item.arrivalDate) : `${t("mandi.lastAvailableLabel")}: ${formatDisplayDate(item.arrivalDate)}`}
                                </Text>
                            </View>
                        ) : null}
                    </View>
                </View>

                <View style={styles.priceCol}>
                    <Text style={styles.modalPrice}>{formatRupees(item.prices.modalPrice)}</Text>
                    <Text style={styles.unitLabel}>/ {item.prices.unitLabelGujarati}</Text>
                    {hasChange ? (
                        <View style={[styles.deltaPill, isUp ? styles.deltaUp : styles.deltaDown]}>
                            {isUp ? <TrendingUp size={10} color={COLORS.success} /> : <TrendingDown size={10} color={COLORS.danger} />}
                            <Text style={[styles.deltaText, isUp ? styles.deltaTextUp : styles.deltaTextDown]}>
                                {isUp ? "+" : ""}
                                {formatRupees(item.priceChange ?? 0)} ({Math.abs(item.priceChangePercent ?? 0)}%)
                            </Text>
                        </View>
                    ) : null}
                </View>
            </View>

            <View style={styles.metricsStrip}>
                <View style={styles.metricCol}>
                    <Text style={styles.metricLabel}>{t("mandi.minPriceLabel")}</Text>
                    <Text style={styles.metricValue}>{formatRupees(item.prices.minPrice)}</Text>
                </View>
                <View style={styles.metricDivider} />
                <View style={styles.metricCol}>
                    <Text style={styles.metricLabel}>{t("mandi.modalPriceLabel")}</Text>
                    <Text style={[styles.metricValue, { color: COLORS.warning }]}>{formatRupees(item.prices.modalPrice)}</Text>
                </View>
                <View style={styles.metricDivider} />
                <View style={styles.metricCol}>
                    <Text style={styles.metricLabel}>{t("mandi.maxPriceLabel")}</Text>
                    <Text style={[styles.metricValue, { color: COLORS.success }]}>{formatRupees(item.prices.maxPrice)}</Text>
                </View>
            </View>

            <View style={styles.footerRow}>
                <Pressable
                    onPress={(e) => {
                        e.stopPropagation();
                        onShare();
                    }}
                    style={styles.shareBtn}
                    hitSlop={6}
                >
                    <Share2 size={12} color={COLORS.success} />
                    <Text style={styles.shareText}>{t("mandi.shareBtn")}</Text>
                </Pressable>

                <View style={styles.trendHintRow}>
                    <Text style={styles.trendHintText}>{t("mandi.trendBtn")}</Text>
                    <ChevronRight size={13} color={COLORS.warning} />
                </View>
            </View>
        </ScalePressable>
    );
};

const styles = StyleSheet.create({
    card: {
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.lg,
        borderWidth: 1,
        borderColor: COLORS.border,
        padding: SPACING.md - 1,
        marginBottom: SPACING.sm + 1,
        gap: SPACING.sm,
        shadowColor: "#1F2937",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.04,
        shadowRadius: 3,
        elevation: 1,
    },
    topRow: {
        flexDirection: "row",
        alignItems: "flex-start",
        gap: SPACING.sm,
    },
    titleCol: {
        flex: 1,
        gap: 3,
    },
    title: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    subRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
    },
    subText: {
        fontSize: 12,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    badgeRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 5,
        marginTop: 2,
    },
    varietyPill: {
        backgroundColor: COLORS.slateTagBg,
        borderRadius: RADIUS.pill,
        paddingHorizontal: 7,
        paddingVertical: 2,
    },
    varietyText: {
        fontSize: 10.5,
        fontWeight: "700",
        color: COLORS.slateTagText,
    },
    datePill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
        backgroundColor: COLORS.successTint,
        borderRadius: RADIUS.pill,
        paddingHorizontal: 7,
        paddingVertical: 2,
    },
    datePillFallback: {
        backgroundColor: COLORS.warningTint,
    },
    datePillText: {
        fontSize: 10.5,
        fontWeight: "700",
        color: COLORS.success,
    },
    datePillTextFallback: {
        color: COLORS.warning,
    },
    priceCol: {
        alignItems: "flex-end",
        gap: 2,
    },
    modalPrice: {
        fontSize: FONT_SIZES.lg,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    unitLabel: {
        fontSize: 10.5,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    deltaPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
        borderRadius: RADIUS.pill,
        paddingHorizontal: 6,
        paddingVertical: 1.5,
        marginTop: 2,
    },
    deltaUp: {
        backgroundColor: COLORS.successTint,
    },
    deltaDown: {
        backgroundColor: COLORS.dangerTint,
    },
    deltaText: {
        fontSize: 10.5,
        fontWeight: "800",
    },
    deltaTextUp: {
        color: COLORS.success,
    },
    deltaTextDown: {
        color: COLORS.danger,
    },
    metricsStrip: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: COLORS.background,
        borderRadius: RADIUS.md,
        borderWidth: 1,
        borderColor: COLORS.surfaceMuted,
        paddingVertical: 7,
        paddingHorizontal: 4,
    },
    metricCol: {
        flex: 1,
        alignItems: "center",
        gap: 2,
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
        fontSize: 13.5,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    footerRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    shareBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: COLORS.successTint,
        borderWidth: 1,
        borderColor: "#BBF7D0",
        borderRadius: RADIUS.pill,
        paddingHorizontal: 10,
        paddingVertical: 4,
    },
    shareText: {
        fontSize: 11.5,
        fontWeight: "700",
        color: COLORS.success,
    },
    trendHintRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 2,
    },
    trendHintText: {
        fontSize: 12,
        fontWeight: "800",
        color: COLORS.warning,
    },
});
