import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowDownUp, ArrowLeft, Calendar, ChevronDown, MapPin, Star, X } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { AppButton, AppCard, FadeInSlide, ScreenWrapper } from "@/components/ui";
import { COLORS, FONT_SIZES, MANDI_PRICE_UNIT, MANDI_SORT_BY, MANDI_SORT_ORDER, RADIUS, ROUTES, SPACING, TOUCH_TARGET } from "@/constants";
import { MandiPriceCard } from "@/modules/mandi/MandiPriceCard";
import { MandiUnitToggle, shareMandiPriceRecord } from "@/modules/mandi/MandiUnitToggle";
import { sortMandiCommodities } from "@/modules/mandi/mandiSearch";
import { mandiService } from "@/services";
import type { IMandiCommoditySummary } from "@/types";
import { formatDisplayDate } from "@/utils";

export default function MandiCommodityCompareScreen() {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const { commodityId, unit: paramUnit } = useLocalSearchParams<{ commodityId: string; unit?: string }>();

    const [unit, setUnit] = useState<MANDI_PRICE_UNIT>(paramUnit === MANDI_PRICE_UNIT.QUINTAL ? MANDI_PRICE_UNIT.QUINTAL : MANDI_PRICE_UNIT.MAN);
    const [sortOrder, setSortOrder] = useState<MANDI_SORT_ORDER>(MANDI_SORT_ORDER.DESC);
    const [selectedDistrict, setSelectedDistrict] = useState<string>("");
    const [selectedVariety, setSelectedVariety] = useState<string>("");
    const [selectedGrade, setSelectedGrade] = useState<string>("");
    const [districtModalOpen, setDistrictModalOpen] = useState(false);

    const { data: districts = [] } = useQuery({
        queryKey: ["mandi", "districts"],
        queryFn: () => mandiService.getDistricts(),
        staleTime: 10 * 60_000,
    });

    const { data, isLoading, isError, refetch, isRefetching } = useQuery({
        queryKey: ["mandi", "compare", commodityId, unit, sortOrder, selectedDistrict, selectedVariety, selectedGrade],
        queryFn: () =>
            mandiService.compareCommodityPrices(commodityId, {
                unit,
                sortBy: MANDI_SORT_BY.MODAL_PRICE,
                sortOrder,
                ...(selectedDistrict ? { district: selectedDistrict } : {}),
                ...(selectedVariety ? { variety: selectedVariety } : {}),
                ...(selectedGrade ? { grade: selectedGrade } : {}),
            }),
        enabled: Boolean(commodityId),
        staleTime: 5 * 60_000,
        placeholderData: keepPreviousData,
    });

    const toggleFavMutation = useMutation({
        mutationFn: () => mandiService.toggleFavoriteCommodity(commodityId),
        onSuccess: (updated) => {
            queryClient.setQueryData(["mandi", "preferences"], updated);
            const nextFav = updated.favoriteCommodityIds.includes(commodityId);
            void queryClient.invalidateQueries({ queryKey: ["mandi", "compare", commodityId] });
            queryClient.setQueryData<IMandiCommoditySummary[]>(["mandi", "commodities"], (prev) =>
                prev ? sortMandiCommodities(prev.map((c) => (c.id === commodityId ? { ...c, isFavorite: nextFav } : c))) : prev,
            );
        },
    });

    const handleUnitChange = (nextUnit: MANDI_PRICE_UNIT) => {
        if (nextUnit === unit) {
            return;
        }
        setUnit(nextUnit);
        void mandiService.updatePreferences({ preferredUnit: nextUnit }).catch(() => {});
    };

    const commodity = data?.commodity;
    const records = data?.records || [];
    const varieties = data?.availableVarieties || [];
    const grades = data?.availableGrades || [];

    const selectedDistLabel = selectedDistrict ? districts.find((d) => d.district === selectedDistrict)?.districtGujarati || selectedDistrict : t("mandi.allDistricts");

    return (
        <ScreenWrapper padded={false}>
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
                    <ArrowLeft size={22} color={COLORS.textPrimary} />
                </Pressable>
                <View style={styles.titleWrap}>
                    <Text style={styles.headerTitle} numberOfLines={1}>
                        {commodity?.nameGujarati || commodity?.name || t("mandi.tabCrops")}
                    </Text>
                    {commodity?.nameGujarati ? (
                        <Text style={styles.headerSub} numberOfLines={1}>
                            {commodity.name}
                        </Text>
                    ) : null}
                </View>

                <Pressable onPress={() => toggleFavMutation.mutate()} style={styles.favBtn} hitSlop={8}>
                    <Star size={19} color={commodity?.isFavorite ? COLORS.accent : COLORS.textMuted} fill={commodity?.isFavorite ? COLORS.accent : "transparent"} />
                </Pressable>
            </View>

            {data?.isShowingFallbackLatest && data.latestArrivalDate ? (
                <View style={styles.fallbackBanner}>
                    <Calendar size={12} color={COLORS.warning} />
                    <Text style={styles.fallbackText} numberOfLines={1}>
                        {t("mandi.yardFallbackThinNote", { date: formatDisplayDate(data.latestArrivalDate) })}
                    </Text>
                </View>
            ) : null}

            <View style={styles.filtersWrap}>
                <MandiUnitToggle unit={unit} onChange={handleUnitChange} fullWidth />

                <View style={styles.primaryFilterRow}>
                    <Pressable onPress={() => setSortOrder((prev) => (prev === MANDI_SORT_ORDER.DESC ? MANDI_SORT_ORDER.ASC : MANDI_SORT_ORDER.DESC))} style={[styles.filterPill, styles.sortPill]}>
                        <ArrowDownUp size={13} color={COLORS.warning} />
                        <Text style={styles.sortPillText}>{sortOrder === MANDI_SORT_ORDER.DESC ? t("mandi.sortHighToLow") : t("mandi.sortLowToHigh")}</Text>
                    </Pressable>

                    <Pressable onPress={() => setDistrictModalOpen(true)} style={[styles.filterPill, Boolean(selectedDistrict) && styles.filterPillActive]}>
                        <MapPin size={13} color={selectedDistrict ? COLORS.warning : COLORS.textSecondary} />
                        <Text style={[styles.filterPillText, Boolean(selectedDistrict) && styles.filterPillTextActive]} numberOfLines={1}>
                            {selectedDistLabel}
                        </Text>
                        <ChevronDown size={13} color={selectedDistrict ? COLORS.warning : COLORS.textSecondary} />
                    </Pressable>
                </View>

                {varieties.length > 1 || grades.length > 1 ? (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsScroll}>
                        {varieties.length > 1 ? (
                            <>
                                <Pressable onPress={() => setSelectedVariety("")} style={[styles.chipBtn, !selectedVariety && styles.chipBtnActive]}>
                                    <Text style={[styles.chipText, !selectedVariety && styles.chipTextActive]}>{t("mandi.allVarieties")}</Text>
                                </Pressable>
                                {varieties.map((v) => (
                                    <Pressable
                                        key={`v-${v}`}
                                        onPress={() => setSelectedVariety(selectedVariety === v ? "" : v)}
                                        style={[styles.chipBtn, selectedVariety === v && styles.chipBtnActive]}
                                    >
                                        <Text style={[styles.chipText, selectedVariety === v && styles.chipTextActive]}>{v}</Text>
                                    </Pressable>
                                ))}
                            </>
                        ) : null}

                        {grades.length > 1 ? (
                            <>
                                <Pressable onPress={() => setSelectedGrade("")} style={[styles.chipBtn, !selectedGrade && styles.chipBtnActive]}>
                                    <Text style={[styles.chipText, !selectedGrade && styles.chipTextActive]}>{t("mandi.allGrades")}</Text>
                                </Pressable>
                                {grades.map((g) => (
                                    <Pressable key={`g-${g}`} onPress={() => setSelectedGrade(selectedGrade === g ? "" : g)} style={[styles.chipBtn, selectedGrade === g && styles.chipBtnActive]}>
                                        <Text style={[styles.chipText, selectedGrade === g && styles.chipTextActive]}>{g}</Text>
                                    </Pressable>
                                ))}
                            </>
                        ) : null}
                    </ScrollView>
                ) : null}
            </View>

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
                    data={records}
                    keyExtractor={(item) => item.id}
                    contentContainerStyle={records.length === 0 ? styles.emptyWrap : styles.listContent}
                    refreshing={isRefetching}
                    onRefresh={() => void refetch()}
                    showsVerticalScrollIndicator={false}
                    renderItem={({ item, index }) => (
                        <FadeInSlide delay={Math.min(index * 25, 160)} offsetY={6}>
                            <MandiPriceCard
                                item={item}
                                primaryMode="yard"
                                onPress={() =>
                                    router.push({
                                        pathname: ROUTES.MANDI_PRICE_HISTORY,
                                        params: {
                                            yardId: item.yardId,
                                            commodityId: item.commodityId,
                                            variety: item.variety,
                                            grade: item.grade,
                                            unit,
                                        },
                                    })
                                }
                                onShare={() => void shareMandiPriceRecord(t, item)}
                            />
                        </FadeInSlide>
                    )}
                    ListFooterComponent={records.length > 0 ? <Text style={styles.attributionFooter}>{t("mandi.attributionNote")}</Text> : undefined}
                    ListEmptyComponent={
                        <AppCard style={styles.emptyCard}>
                            <Text style={styles.emptyTitle}>{t("mandi.noCompareRecords")}</Text>
                        </AppCard>
                    }
                />
            )}

            <Modal visible={districtModalOpen} transparent animationType="fade" onRequestClose={() => setDistrictModalOpen(false)}>
                <Pressable style={styles.modalBackdrop} onPress={() => setDistrictModalOpen(false)}>
                    <View style={styles.modalSheet}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>{t("mandi.allDistricts")}</Text>
                            <Pressable onPress={() => setDistrictModalOpen(false)} hitSlop={8}>
                                <X size={20} color={COLORS.textSecondary} />
                            </Pressable>
                        </View>
                        <ScrollView style={styles.modalScroll}>
                            <Pressable
                                onPress={() => {
                                    setSelectedDistrict("");
                                    setDistrictModalOpen(false);
                                }}
                                style={[styles.modalRow, !selectedDistrict && styles.modalRowActive]}
                            >
                                <Text style={[styles.modalRowText, !selectedDistrict && styles.modalRowTextActive]}>{t("mandi.allDistricts")}</Text>
                            </Pressable>
                            {districts.map((dist) => (
                                <Pressable
                                    key={dist.district}
                                    onPress={() => {
                                        setSelectedDistrict(dist.district);
                                        setDistrictModalOpen(false);
                                    }}
                                    style={[styles.modalRow, selectedDistrict === dist.district && styles.modalRowActive]}
                                >
                                    <View style={styles.modalDistLeft}>
                                        <Text style={[styles.modalRowText, selectedDistrict === dist.district && styles.modalRowTextActive]}>{dist.districtGujarati || dist.district}</Text>
                                        {dist.isMyDistrict ? (
                                            <View style={styles.myDistrictTag}>
                                                <Text style={styles.myDistrictText}>{t("mandi.myDistrictTag")}</Text>
                                            </View>
                                        ) : dist.isNearbyDistrict ? (
                                            <View style={styles.nearbyDistrictTag}>
                                                <Text style={styles.nearbyDistrictText}>{t("mandi.nearbyDistrictTag")}</Text>
                                            </View>
                                        ) : null}
                                    </View>
                                </Pressable>
                            ))}
                        </ScrollView>
                    </View>
                </Pressable>
            </Modal>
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
    favBtn: {
        padding: 4,
    },
    fallbackBanner: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        backgroundColor: COLORS.warningTint,
        paddingHorizontal: SPACING.md,
        paddingVertical: 4,
        borderBottomWidth: 1,
        borderBottomColor: "#FDE68A",
    },
    fallbackText: {
        flex: 1,
        fontSize: 11.5,
        fontWeight: "700",
        color: COLORS.warning,
    },
    filtersWrap: {
        paddingHorizontal: SPACING.md,
        paddingTop: SPACING.sm,
        paddingBottom: SPACING.xs,
        gap: SPACING.xs + 2,
    },
    primaryFilterRow: {
        flexDirection: "row",
        gap: 8,
    },
    filterPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: COLORS.surface,
        borderWidth: 1,
        borderColor: COLORS.border,
        borderRadius: RADIUS.pill,
        paddingHorizontal: 10,
        paddingVertical: 6,
    },
    sortPill: {
        backgroundColor: COLORS.warningTint,
        borderColor: "#FCD34D",
    },
    sortPillText: {
        fontSize: 12,
        fontWeight: "800",
        color: COLORS.warning,
    },
    filterPillActive: {
        backgroundColor: COLORS.warningTint,
        borderColor: "#FCD34D",
    },
    filterPillText: {
        fontSize: 12,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    filterPillTextActive: {
        color: COLORS.warning,
    },
    chipsScroll: {
        gap: 6,
        paddingVertical: 2,
    },
    chipBtn: {
        backgroundColor: COLORS.surface,
        borderWidth: 1,
        borderColor: COLORS.border,
        borderRadius: RADIUS.pill,
        paddingHorizontal: 9,
        paddingVertical: 5,
    },
    chipBtnActive: {
        backgroundColor: COLORS.slateTagBg,
        borderColor: COLORS.slateTagText,
    },
    chipText: {
        fontSize: 11.5,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    chipTextActive: {
        color: COLORS.slateTagText,
        fontWeight: "800",
    },
    center: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
    },
    listContent: {
        paddingHorizontal: SPACING.md,
        paddingTop: SPACING.xs,
        paddingBottom: SPACING.xxl,
    },
    emptyWrap: {
        flexGrow: 1,
        justifyContent: "center",
        padding: SPACING.lg,
    },
    emptyCard: {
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
    modalBackdrop: {
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.4)",
        justifyContent: "flex-end",
    },
    modalSheet: {
        backgroundColor: COLORS.surface,
        borderTopLeftRadius: RADIUS.xl,
        borderTopRightRadius: RADIUS.xl,
        maxHeight: "70%",
        paddingBottom: SPACING.lg,
    },
    modalHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: SPACING.lg,
        paddingVertical: SPACING.md,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.border,
    },
    modalTitle: {
        fontSize: FONT_SIZES.lg,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    modalScroll: {
        paddingHorizontal: SPACING.md,
        paddingTop: SPACING.xs,
    },
    modalRow: {
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.sm + 4,
        borderRadius: RADIUS.md,
    },
    modalRowActive: {
        backgroundColor: COLORS.warningTint,
    },
    modalDistLeft: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    myDistrictTag: {
        backgroundColor: COLORS.warningTint,
        borderRadius: RADIUS.pill,
        paddingHorizontal: 6,
        paddingVertical: 1.5,
    },
    myDistrictText: {
        fontSize: 10,
        fontWeight: "800",
        color: COLORS.warning,
    },
    nearbyDistrictTag: {
        backgroundColor: COLORS.slateTagBg,
        borderRadius: RADIUS.pill,
        paddingHorizontal: 6,
        paddingVertical: 1.5,
    },
    nearbyDistrictText: {
        fontSize: 10,
        fontWeight: "700",
        color: COLORS.slateTagText,
    },
    modalRowText: {
        fontSize: FONT_SIZES.sm + 1,
        fontWeight: "600",
        color: COLORS.textPrimary,
    },
    modalRowTextActive: {
        color: COLORS.warning,
        fontWeight: "800",
    },
});
