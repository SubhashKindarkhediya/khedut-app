import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, Calendar, LayoutGrid, Search, Share2, Sprout, Star, Table2, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { AppButton, AppCard, ScreenWrapper, VoiceMicButton } from "@/components/ui";
import { COLORS, FONT_SIZES, MANDI_PRICE_UNIT, RADIUS, ROUTES, SPACING, TOUCH_TARGET } from "@/constants";
import { MandiPriceCard } from "@/modules/mandi/MandiPriceCard";
import { MandiPriceTableHeader, MandiPriceTableRow } from "@/modules/mandi/MandiPriceTable";
import { MandiUnitToggle, shareMandiPriceRecord, shareMandiYardPrices } from "@/modules/mandi/MandiUnitToggle";
import { matchesMandiQuery, sortMandiYards } from "@/modules/mandi/mandiSearch";
import { mandiService } from "@/services";
import type { IMandiYardSummary } from "@/types";
import { formatDisplayDate } from "@/utils";

export default function MandiYardDetailScreen() {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const { yardId, unit: paramUnit } = useLocalSearchParams<{ yardId: string; unit?: string }>();

    const [unit, setUnit] = useState<MANDI_PRICE_UNIT>(paramUnit === MANDI_PRICE_UNIT.QUINTAL ? MANDI_PRICE_UNIT.QUINTAL : MANDI_PRICE_UNIT.MAN);
    const [searchQuery, setSearchQuery] = useState("");
    const [onlyMyCrops, setOnlyMyCrops] = useState(false);
    const [viewMode, setViewMode] = useState<"TABLE" | "CARDS">("TABLE");

    const { data, isLoading, isError, refetch, isRefetching } = useQuery({
        queryKey: ["mandi", "yardPrices", yardId, unit],
        queryFn: () => mandiService.getYardPrices(yardId, { unit }),
        enabled: Boolean(yardId),
        staleTime: 5 * 60_000,
        placeholderData: keepPreviousData,
    });

    const toggleFavMutation = useMutation({
        mutationFn: () => mandiService.toggleFavoriteYard(yardId),
        onSuccess: (updated) => {
            queryClient.setQueryData(["mandi", "preferences"], updated);
            const nextFav = updated.favoriteYardIds.includes(yardId);
            void queryClient.invalidateQueries({ queryKey: ["mandi", "yardPrices", yardId] });
            queryClient.setQueryData<IMandiYardSummary[]>(["mandi", "yards"], (prev) => (prev ? sortMandiYards(prev.map((y) => (y.id === yardId ? { ...y, isFavorite: nextFav } : y))) : prev));
        },
    });

    const handleUnitChange = (nextUnit: MANDI_PRICE_UNIT) => {
        if (nextUnit === unit) {
            return;
        }
        setUnit(nextUnit);
        void mandiService.updatePreferences({ preferredUnit: nextUnit }).catch(() => {});
    };

    const allRecords = data?.records || [];
    const myCropsCount = useMemo(() => allRecords.filter((r) => r.isMyCrop).length, [allRecords]);

    const filteredRecords = useMemo(() => {
        let list = allRecords;
        if (onlyMyCrops) {
            list = list.filter((r) => r.isMyCrop);
        }
        if (!searchQuery.trim()) {
            return list;
        }
        return list.filter((r) => matchesMandiQuery(searchQuery, [r.commodityName, r.commodityNameGujarati, r.variety, r.searchTerms]));
    }, [allRecords, onlyMyCrops, searchQuery]);

    const yard = data?.yard;

    return (
        <ScreenWrapper padded={false}>
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
                    <ArrowLeft size={22} color={COLORS.textPrimary} />
                </Pressable>
                <View style={styles.titleWrap}>
                    <Text style={styles.headerTitle} numberOfLines={1}>
                        {yard?.nameGujarati || yard?.name || t("mandi.title")}
                    </Text>
                    {yard ? (
                        <Text style={styles.headerSub} numberOfLines={1}>
                            {[yard.districtGujarati || yard.district, allRecords.length > 0 ? t("mandi.commoditiesCount", { count: filteredRecords.length }) : yard.nameGujarati ? yard.name : null]
                                .filter(Boolean)
                                .join(" • ")}
                        </Text>
                    ) : null}
                </View>

                <Pressable onPress={() => toggleFavMutation.mutate()} style={styles.favBtn} hitSlop={8}>
                    <Star size={19} color={yard?.isFavorite ? COLORS.accent : COLORS.textMuted} fill={yard?.isFavorite ? COLORS.accent : "transparent"} />
                </Pressable>

                {yard && filteredRecords.length > 0 ? (
                    <Pressable
                        onPress={() =>
                            void shareMandiYardPrices(t, {
                                yard,
                                records: filteredRecords,
                                latestArrivalDate: data?.latestArrivalDate,
                                unitLabelGujarati: data?.unitLabelGujarati || t("mandi.unitManShort"),
                                onlyMyCrops,
                                attribution: data?.attribution,
                            })
                        }
                        style={styles.shareIconBtn}
                        hitSlop={8}
                    >
                        <Share2 size={17} color={COLORS.success} />
                    </Pressable>
                ) : null}
            </View>

            <View style={styles.dateUnitBar}>
                <View style={styles.dateInfoWrap}>
                    {data?.latestArrivalDate ? (
                        <>
                            <Calendar size={12} color={COLORS.warning} />
                            <Text style={styles.dateStripText}>{t("mandi.yardFallbackThinNote", { date: formatDisplayDate(data.latestArrivalDate) })}</Text>
                        </>
                    ) : null}
                </View>

                <MandiUnitToggle unit={unit} onChange={handleUnitChange} compact />
            </View>

            <View style={styles.controlsWrap}>
                <View style={styles.searchBar}>
                    <Search size={17} color={COLORS.textMuted} />
                    <TextInput
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                        placeholder={t("mandi.searchCropPlaceholder")}
                        placeholderTextColor={COLORS.textMuted}
                        style={styles.searchInput}
                        numberOfLines={1}
                    />
                    {searchQuery ? (
                        <Pressable onPress={() => setSearchQuery("")} hitSlop={8}>
                            <X size={16} color={COLORS.textMuted} />
                        </Pressable>
                    ) : null}
                    <VoiceMicButton value={searchQuery} onChangeText={setSearchQuery} />
                </View>

                {allRecords.length > 0 ? (
                    <View style={styles.myCropFilterRow}>
                        <Pressable onPress={() => setOnlyMyCrops((prev) => !prev)} style={[styles.cropFilterPill, onlyMyCrops && styles.cropFilterPillMyActive]}>
                            <Sprout size={13} color={onlyMyCrops ? COLORS.primary : COLORS.textSecondary} />
                            <Text style={[styles.cropFilterText, onlyMyCrops && styles.cropFilterTextMyActive]}>{t("mandi.yardMyCropsTab", { count: myCropsCount })}</Text>
                            {onlyMyCrops ? <X size={12} color={COLORS.primary} /> : null}
                        </Pressable>

                        <View style={styles.viewToggleTrack}>
                            <Pressable onPress={() => setViewMode("TABLE")} style={[styles.viewToggleBtn, viewMode === "TABLE" && styles.viewToggleBtnActive]} hitSlop={4}>
                                <Table2 size={12} color={viewMode === "TABLE" ? COLORS.warning : COLORS.textSecondary} />
                                <Text style={[styles.viewToggleText, viewMode === "TABLE" && styles.viewToggleTextActive]}>{t("mandi.viewTable")}</Text>
                            </Pressable>
                            <Pressable onPress={() => setViewMode("CARDS")} style={[styles.viewToggleBtn, viewMode === "CARDS" && styles.viewToggleBtnActive]} hitSlop={4}>
                                <LayoutGrid size={12} color={viewMode === "CARDS" ? COLORS.warning : COLORS.textSecondary} />
                                <Text style={[styles.viewToggleText, viewMode === "CARDS" && styles.viewToggleTextActive]}>{t("mandi.viewCards")}</Text>
                            </Pressable>
                        </View>
                    </View>
                ) : null}
            </View>

            {!isLoading && !isError && viewMode === "TABLE" && filteredRecords.length > 0 ? <MandiPriceTableHeader /> : null}

            {isLoading ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={COLORS.warning} />
                </View>
            ) : isError ? (
                <View style={styles.emptyWrap}>
                    <AppCard style={styles.emptyCard}>
                        <Text style={styles.emptyTitle}>{t("mandi.errorLoadTitle")}</Text>
                        <Text style={styles.emptySub}>{t("mandi.errorLoadSub")}</Text>
                        <AppButton title={t("common.retry")} onPress={() => void refetch()} />
                    </AppCard>
                </View>
            ) : (
                <FlatList
                    data={filteredRecords}
                    keyExtractor={(item) => item.id}
                    initialNumToRender={12}
                    maxToRenderPerBatch={12}
                    windowSize={5}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={filteredRecords.length === 0 ? styles.emptyListContent : viewMode === "TABLE" ? styles.tableListContent : styles.listContent}
                    refreshing={isRefetching}
                    onRefresh={() => void refetch()}
                    showsVerticalScrollIndicator={false}
                    renderItem={({ item, index }) => {
                        const openHistory = () =>
                            router.push({
                                pathname: ROUTES.MANDI_PRICE_HISTORY,
                                params: {
                                    yardId: item.yardId,
                                    commodityId: item.commodityId,
                                    variety: item.variety,
                                    grade: item.grade,
                                    unit,
                                },
                            });

                        if (viewMode === "TABLE") {
                            return (
                                <MandiPriceTableRow item={item} index={index} isLast={index === filteredRecords.length - 1} onPress={openHistory} onShare={() => void shareMandiPriceRecord(t, item)} />
                            );
                        }

                        return <MandiPriceCard item={item} primaryMode="commodity" hideFallbackBadge onPress={openHistory} onShare={() => void shareMandiPriceRecord(t, item)} />;
                    }}
                    ListFooterComponent={filteredRecords.length > 0 ? <Text style={styles.attributionFooter}>{t("mandi.attributionNote")}</Text> : undefined}
                    ListEmptyComponent={
                        <AppCard style={styles.emptyCard}>
                            <Text style={styles.emptyTitle}>{onlyMyCrops ? t("mandi.noMyCropsInYard") : t("mandi.noPricesForYard")}</Text>
                        </AppCard>
                    }
                />
            )}
        </ScreenWrapper>
    );
}

const styles = StyleSheet.create({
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
    favBtn: {
        padding: 4,
    },
    dateUnitBar: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
        backgroundColor: "#FBF7EE",
        paddingHorizontal: SPACING.md,
        paddingVertical: 6,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.border,
    },
    dateInfoWrap: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
    },
    dateStripText: {
        flex: 1,
        fontSize: 11.5,
        fontWeight: "700",
        color: COLORS.textSecondary,
        lineHeight: 16,
    },
    controlsWrap: {
        paddingHorizontal: SPACING.md,
        paddingTop: SPACING.sm,
        paddingBottom: SPACING.xs,
        gap: SPACING.xs + 2,
    },
    center: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
    },
    searchBar: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.md,
        borderWidth: 1,
        borderColor: COLORS.border,
        paddingHorizontal: SPACING.sm + 2,
        height: 42,
    },
    searchInput: {
        flex: 1,
        minWidth: 0,
        fontSize: FONT_SIZES.sm,
        color: COLORS.textPrimary,
        paddingVertical: 0,
    },
    myCropFilterRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 10,
    },
    viewToggleTrack: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: COLORS.surfaceMuted,
        borderRadius: RADIUS.pill,
        padding: 2,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    viewToggleBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        paddingHorizontal: 9,
        paddingVertical: 4,
        borderRadius: RADIUS.pill,
    },
    viewToggleBtnActive: {
        backgroundColor: COLORS.surface,
        shadowColor: "#1F2937",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.08,
        shadowRadius: 2,
        elevation: 1,
    },
    viewToggleText: {
        fontSize: 11,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    viewToggleTextActive: {
        color: COLORS.warning,
        fontWeight: "800",
    },
    cropFilterPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        backgroundColor: COLORS.surface,
        borderWidth: 1,
        borderColor: COLORS.border,
        borderRadius: RADIUS.pill,
        paddingHorizontal: 11,
        paddingVertical: 6,
    },
    cropFilterPillMyActive: {
        backgroundColor: COLORS.primaryTint,
        borderColor: "#86EFAC",
    },
    cropFilterText: {
        fontSize: 12,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    cropFilterTextMyActive: {
        color: COLORS.primary,
        fontWeight: "800",
    },
    listContent: {
        paddingHorizontal: SPACING.md,
        paddingTop: SPACING.xs,
        paddingBottom: SPACING.xxl,
    },
    tableListContent: {
        paddingHorizontal: SPACING.md,
        paddingTop: 0,
        paddingBottom: SPACING.xxl,
    },
    emptyListContent: {
        flexGrow: 1,
        paddingHorizontal: SPACING.md,
        paddingBottom: SPACING.xxl,
    },
    emptyWrap: {
        flexGrow: 1,
        justifyContent: "center",
        padding: SPACING.lg,
    },
    emptyCard: {
        marginTop: SPACING.lg,
        padding: SPACING.lg,
        alignItems: "center",
        gap: SPACING.sm,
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
    attributionFooter: {
        textAlign: "center",
        fontSize: 11,
        fontWeight: "600",
        color: COLORS.textMuted,
        marginTop: SPACING.sm,
    },
});
