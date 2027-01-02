import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { ArrowLeft, Calendar, ChevronDown, ChevronRight, MapPin, Search, Sprout, Star, Store, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { AppButton, AppCard, ScalePressable, ScreenWrapper, VoiceMicButton } from "@/components/ui";
import { COLORS, FONT_SIZES, RADIUS, ROUTES, SPACING, TOUCH_TARGET } from "@/constants";
import { matchesMandiQuery, sortMandiCommodities, sortMandiYards } from "@/modules/mandi/mandiSearch";
import { mandiService } from "@/services";
import type { IMandiCommoditySummary, IMandiYardSummary } from "@/types";
import { formatDisplayDate } from "@/utils";

type TMandiMainTab = "YARDS" | "CROPS";

export default function MandiHubScreen() {
    const { t } = useTranslation();
    const queryClient = useQueryClient();

    const [activeTab, setActiveTab] = useState<TMandiMainTab>("YARDS");
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedDistrict, setSelectedDistrict] = useState<string>("");
    const [selectedCategory, setSelectedCategory] = useState<string>("");
    const [onlyFavorites, setOnlyFavorites] = useState(false);
    const [districtModalOpen, setDistrictModalOpen] = useState(false);

    const { data: districts = [] } = useQuery({
        queryKey: ["mandi", "districts"],
        queryFn: () => mandiService.getDistricts(),
        staleTime: 10 * 60_000,
    });

    const { data: categories = [] } = useQuery({
        queryKey: ["mandi", "categories"],
        queryFn: () => mandiService.getCommodityCategories(),
        staleTime: 10 * 60_000,
    });

    const {
        data: yards = [],
        isLoading: isLoadingYards,
        isError: isYardsError,
        refetch: refetchYards,
        isRefetching: isRefetchingYards,
    } = useQuery({
        queryKey: ["mandi", "yards"],
        queryFn: () => mandiService.getYards(),
        staleTime: 5 * 60_000,
    });

    const {
        data: commodities = [],
        isLoading: isLoadingCrops,
        isError: isCropsError,
        refetch: refetchCrops,
        isRefetching: isRefetchingCrops,
    } = useQuery({
        queryKey: ["mandi", "commodities"],
        queryFn: () => mandiService.getCommodities(),
        staleTime: 5 * 60_000,
    });

    const toggleYardFavMutation = useMutation({
        mutationFn: (yardId: string) => mandiService.toggleFavoriteYard(yardId),
        onMutate: async (yardId) => {
            await queryClient.cancelQueries({ queryKey: ["mandi", "yards"] });
            const previousYards = queryClient.getQueryData<IMandiYardSummary[]>(["mandi", "yards"]);
            if (previousYards) {
                queryClient.setQueryData<IMandiYardSummary[]>(["mandi", "yards"], sortMandiYards(previousYards.map((y) => (y.id === yardId ? { ...y, isFavorite: !y.isFavorite } : y))));
            }
            return { previousYards };
        },
        onError: (_err, _yardId, context) => {
            if (context?.previousYards) {
                queryClient.setQueryData(["mandi", "yards"], context.previousYards);
            }
        },
        onSuccess: (updated, yardId) => {
            queryClient.setQueryData(["mandi", "preferences"], updated);
            void queryClient.invalidateQueries({ queryKey: ["mandi", "yardPrices", yardId], refetchType: "inactive" });
        },
    });

    const toggleCropFavMutation = useMutation({
        mutationFn: (commodityId: string) => mandiService.toggleFavoriteCommodity(commodityId),
        onMutate: async (commodityId) => {
            await queryClient.cancelQueries({ queryKey: ["mandi", "commodities"] });
            const previousCrops = queryClient.getQueryData<IMandiCommoditySummary[]>(["mandi", "commodities"]);
            if (previousCrops) {
                queryClient.setQueryData<IMandiCommoditySummary[]>(
                    ["mandi", "commodities"],
                    sortMandiCommodities(previousCrops.map((c) => (c.id === commodityId ? { ...c, isFavorite: !c.isFavorite } : c))),
                );
            }
            return { previousCrops };
        },
        onError: (_err, _commodityId, context) => {
            if (context?.previousCrops) {
                queryClient.setQueryData(["mandi", "commodities"], context.previousCrops);
            }
        },
        onSuccess: (updated, commodityId) => {
            queryClient.setQueryData(["mandi", "preferences"], updated);
            void queryClient.invalidateQueries({ queryKey: ["mandi", "compare", commodityId], refetchType: "inactive" });
        },
    });

    const filteredYards = useMemo(() => {
        let list = yards;
        if (selectedDistrict) {
            const target = selectedDistrict.toLowerCase();
            list = list.filter((y) => y.district.toLowerCase() === target);
        }
        if (onlyFavorites) {
            list = list.filter((y) => y.isFavorite);
        }
        if (!searchQuery.trim()) {
            return list;
        }
        return list.filter((y) => matchesMandiQuery(searchQuery, [y.name, y.nameGujarati, y.district, y.districtGujarati, y.searchTerms]));
    }, [yards, selectedDistrict, onlyFavorites, searchQuery]);

    const filteredCommodities = useMemo(() => {
        let list = commodities;
        if (selectedCategory) {
            list = list.filter((c) => c.category === selectedCategory);
        }
        if (onlyFavorites) {
            list = list.filter((c) => c.isFavorite);
        }
        if (!searchQuery.trim()) {
            return list;
        }
        return list.filter((c) => matchesMandiQuery(searchQuery, [c.name, c.nameGujarati, c.categoryGujarati, c.searchTerms]));
    }, [commodities, selectedCategory, onlyFavorites, searchQuery]);

    const selectedDistrictLabel = useMemo(() => {
        if (!selectedDistrict) {
            return t("mandi.allDistricts");
        }
        const match = districts.find((d) => d.district === selectedDistrict);
        return match?.districtGujarati || match?.district || selectedDistrict;
    }, [districts, selectedDistrict, t]);

    const renderYardCard = ({ item: yard }: { item: IMandiYardSummary }) => (
        <ScalePressable
            onPress={() =>
                router.push({
                    pathname: ROUTES.MANDI_YARD_DETAIL,
                    params: { yardId: yard.id },
                })
            }
            activeScale={0.985}
            contentStyle={styles.listCard}
        >
            <View style={styles.cardTopRow}>
                <View style={styles.iconCircleAmber}>
                    <Store size={19} color={COLORS.warning} />
                </View>

                <View style={styles.cardMainCol}>
                    <View style={styles.cardTitleRow}>
                        <Text style={styles.cardTitle} numberOfLines={1}>
                            {yard.nameGujarati || yard.name}
                        </Text>
                        {yard.isHighlightYard ? (
                            <View style={styles.myDistrictTag}>
                                <Text style={styles.myDistrictText}>{t("mandi.myDistrictTag")}</Text>
                            </View>
                        ) : null}
                    </View>

                    <View style={styles.cardSubRow}>
                        <MapPin size={11} color={COLORS.textMuted} />
                        <Text style={styles.cardSubText} numberOfLines={1}>
                            {yard.districtGujarati || yard.district}
                            {yard.nameGujarati ? ` • ${yard.name}` : ""}
                        </Text>
                    </View>

                    <View style={styles.cardMetaRow}>
                        {yard.latestArrivalDate ? (
                            <View style={styles.metaChip}>
                                <Calendar size={10} color={COLORS.textSecondary} />
                                <Text style={styles.metaChipText}>{formatDisplayDate(yard.latestArrivalDate)}</Text>
                            </View>
                        ) : null}
                        {yard.commoditiesCount > 0 ? (
                            <View style={styles.metaChip}>
                                <Text style={styles.metaChipText}>{t("mandi.commoditiesCount", { count: yard.commoditiesCount })}</Text>
                            </View>
                        ) : null}
                    </View>
                </View>

                <View style={styles.cardRightCol}>
                    <ChevronRight size={16} color={COLORS.textMuted} />
                    <Pressable
                        onPress={(e) => {
                            e.stopPropagation();
                            toggleYardFavMutation.mutate(yard.id);
                        }}
                        style={[styles.savePill, yard.isFavorite && styles.savePillActive]}
                        hitSlop={6}
                    >
                        <Text style={[styles.savePillText, yard.isFavorite && styles.savePillTextActive]}>{yard.isFavorite ? t("mandi.savedState") : t("mandi.saveAction")}</Text>
                        <Star size={11.5} color={yard.isFavorite ? COLORS.accent : COLORS.textSecondary} fill={yard.isFavorite ? COLORS.accent : "transparent"} />
                    </Pressable>
                </View>
            </View>
        </ScalePressable>
    );

    const renderCropCard = ({ item: crop }: { item: IMandiCommoditySummary }) => (
        <ScalePressable
            onPress={() =>
                router.push({
                    pathname: ROUTES.MANDI_COMMODITY_COMPARE,
                    params: { commodityId: crop.id },
                })
            }
            activeScale={0.985}
            contentStyle={styles.listCard}
        >
            <View style={styles.cardTopRow}>
                <View style={styles.iconCircleGreen}>
                    <Sprout size={19} color={COLORS.primary} />
                </View>

                <View style={styles.cardMainCol}>
                    <View style={styles.cardTitleRow}>
                        <Text style={styles.cardTitle} numberOfLines={1}>
                            {crop.nameGujarati || crop.name}
                        </Text>
                        {crop.isMyCrop ? (
                            <View style={styles.myCropTag}>
                                <Text style={styles.myCropText}>{t("mandi.myCropTag")}</Text>
                            </View>
                        ) : null}
                    </View>

                    <View style={styles.cardMetaRow}>
                        {crop.nameGujarati ? <Text style={styles.cardSubText}>{crop.name}</Text> : null}
                        <View style={styles.metaChip}>
                            <Text style={styles.metaChipText}>{crop.categoryGujarati || crop.category}</Text>
                        </View>
                    </View>
                </View>

                <View style={styles.cardRightCol}>
                    <ChevronRight size={16} color={COLORS.textMuted} />
                    <Pressable
                        onPress={(e) => {
                            e.stopPropagation();
                            toggleCropFavMutation.mutate(crop.id);
                        }}
                        style={[styles.savePill, crop.isFavorite && styles.savePillActive]}
                        hitSlop={6}
                    >
                        <Text style={[styles.savePillText, crop.isFavorite && styles.savePillTextActive]}>{crop.isFavorite ? t("mandi.savedState") : t("mandi.saveAction")}</Text>
                        <Star size={11.5} color={crop.isFavorite ? COLORS.accent : COLORS.textSecondary} fill={crop.isFavorite ? COLORS.accent : "transparent"} />
                    </Pressable>
                </View>
            </View>
        </ScalePressable>
    );

    return (
        <ScreenWrapper padded={false}>
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
                    <ArrowLeft size={22} color={COLORS.textPrimary} />
                </Pressable>
                <View style={styles.titleWrap}>
                    <Text style={styles.headerTitle} numberOfLines={1}>
                        {t("mandi.title")}
                    </Text>
                    <Text style={styles.headerSubtitle} numberOfLines={1}>
                        {t("mandi.subtitle")}
                    </Text>
                </View>
            </View>

            <View style={styles.controlsWrap}>
                <View style={styles.segmentedTrack}>
                    <Pressable onPress={() => setActiveTab("YARDS")} style={[styles.segmentBtn, activeTab === "YARDS" && styles.segmentBtnActive]}>
                        <Text style={[styles.segmentText, activeTab === "YARDS" && styles.segmentTextActive]}>{t("mandi.tabYards")}</Text>
                    </Pressable>
                    <Pressable onPress={() => setActiveTab("CROPS")} style={[styles.segmentBtn, activeTab === "CROPS" && styles.segmentBtnActive]}>
                        <Text style={[styles.segmentText, activeTab === "CROPS" && styles.segmentTextActive]}>{t("mandi.tabCrops")}</Text>
                    </Pressable>
                </View>

                <View style={styles.searchBar}>
                    <Search size={17} color={COLORS.textMuted} />
                    <TextInput
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                        placeholder={activeTab === "YARDS" ? t("mandi.searchYardPlaceholder") : t("mandi.searchCropPlaceholder")}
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

                {activeTab === "YARDS" ? (
                    <View style={styles.filterChipsRow}>
                        <Pressable onPress={() => setDistrictModalOpen(true)} style={[styles.filterPill, Boolean(selectedDistrict) && styles.filterPillActive]}>
                            <MapPin size={13} color={selectedDistrict ? COLORS.warning : COLORS.textSecondary} />
                            <Text style={[styles.filterPillText, Boolean(selectedDistrict) && styles.filterPillTextActive]} numberOfLines={1}>
                                {selectedDistrictLabel}
                            </Text>
                            <ChevronDown size={13} color={selectedDistrict ? COLORS.warning : COLORS.textSecondary} />
                        </Pressable>

                        <Pressable onPress={() => setOnlyFavorites((prev) => !prev)} style={[styles.filterPill, onlyFavorites && styles.filterPillActive]}>
                            <Text style={[styles.filterPillText, onlyFavorites && styles.filterPillTextActive]}>{t("mandi.onlyFavorites")}</Text>
                        </Pressable>

                        <View style={styles.countPill}>
                            <Text style={styles.countPillText}>{t("mandi.yardsCount", { count: filteredYards.length })}</Text>
                        </View>
                    </View>
                ) : (
                    <View style={styles.cropFiltersWrap}>
                        <Text style={styles.cropFilterHint}>{t("mandi.cropFilterHint")}</Text>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryScroll}>
                            <Pressable onPress={() => setOnlyFavorites((prev) => !prev)} style={[styles.filterPill, onlyFavorites && styles.filterPillActive]}>
                                <Text style={[styles.filterPillText, onlyFavorites && styles.filterPillTextActive]}>{t("mandi.onlyFavorites")}</Text>
                            </Pressable>
                            <Pressable onPress={() => setSelectedCategory("")} style={[styles.filterPill, !selectedCategory && styles.filterPillActive]}>
                                <Text style={[styles.filterPillText, !selectedCategory && styles.filterPillTextActive]}>{t("common.all")}</Text>
                            </Pressable>
                            {categories.map((cat) => (
                                <Pressable
                                    key={cat.category}
                                    onPress={() => setSelectedCategory(selectedCategory === cat.category ? "" : cat.category)}
                                    style={[styles.filterPill, selectedCategory === cat.category && styles.filterPillActive]}
                                >
                                    <Text style={[styles.filterPillText, selectedCategory === cat.category && styles.filterPillTextActive]}>
                                        {cat.categoryGujarati} ({cat.count})
                                    </Text>
                                </Pressable>
                            ))}
                        </ScrollView>
                    </View>
                )}
            </View>

            {/* Keep both lists mounted cleanly for instant 0ms tab switching */}
            <View style={[styles.tabPane, activeTab !== "YARDS" && styles.hiddenPane]}>
                {isLoadingYards ? (
                    <View style={styles.center}>
                        <ActivityIndicator size="large" color={COLORS.warning} />
                    </View>
                ) : isYardsError ? (
                    <View style={styles.emptyWrap}>
                        <AppCard style={styles.emptyCard}>
                            <Text style={styles.emptyTitle}>{t("mandi.errorLoadTitle")}</Text>
                            <Text style={styles.emptySub}>{t("mandi.errorLoadSub")}</Text>
                            <AppButton title={t("common.retry")} onPress={() => void refetchYards()} />
                        </AppCard>
                    </View>
                ) : (
                    <FlatList
                        data={filteredYards}
                        keyExtractor={(item) => item.id}
                        renderItem={renderYardCard}
                        initialNumToRender={16}
                        maxToRenderPerBatch={16}
                        windowSize={5}
                        keyboardShouldPersistTaps="handled"
                        contentContainerStyle={filteredYards.length === 0 ? styles.emptyWrap : styles.listContent}
                        refreshing={isRefetchingYards}
                        onRefresh={() => void refetchYards()}
                        showsVerticalScrollIndicator={false}
                        ListFooterComponent={filteredYards.length > 0 ? <Text style={styles.attributionFooter}>{t("mandi.attributionNote")}</Text> : undefined}
                        ListEmptyComponent={
                            <AppCard style={styles.emptyCard}>
                                <Text style={styles.emptyTitle}>{t("mandi.emptyYardsTitle")}</Text>
                                <Text style={styles.emptySub}>{t("mandi.emptyYardsSub")}</Text>
                            </AppCard>
                        }
                    />
                )}
            </View>

            <View style={[styles.tabPane, activeTab !== "CROPS" && styles.hiddenPane]}>
                {isLoadingCrops ? (
                    <View style={styles.center}>
                        <ActivityIndicator size="large" color={COLORS.warning} />
                    </View>
                ) : isCropsError ? (
                    <View style={styles.emptyWrap}>
                        <AppCard style={styles.emptyCard}>
                            <Text style={styles.emptyTitle}>{t("mandi.errorLoadTitle")}</Text>
                            <Text style={styles.emptySub}>{t("mandi.errorLoadSub")}</Text>
                            <AppButton title={t("common.retry")} onPress={() => void refetchCrops()} />
                        </AppCard>
                    </View>
                ) : (
                    <FlatList
                        data={filteredCommodities}
                        keyExtractor={(item) => item.id}
                        renderItem={renderCropCard}
                        initialNumToRender={16}
                        maxToRenderPerBatch={16}
                        windowSize={5}
                        keyboardShouldPersistTaps="handled"
                        contentContainerStyle={filteredCommodities.length === 0 ? styles.emptyWrap : styles.listContent}
                        refreshing={isRefetchingCrops}
                        onRefresh={() => void refetchCrops()}
                        showsVerticalScrollIndicator={false}
                        ListFooterComponent={filteredCommodities.length > 0 ? <Text style={styles.attributionFooter}>{t("mandi.attributionNote")}</Text> : undefined}
                        ListEmptyComponent={
                            <AppCard style={styles.emptyCard}>
                                <Text style={styles.emptyTitle}>{t("mandi.emptyCropsTitle")}</Text>
                                <Text style={styles.emptySub}>{t("mandi.emptyCropsSub")}</Text>
                            </AppCard>
                        }
                    />
                )}
            </View>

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
                            {districts.map((dist) => {
                                const isActive = selectedDistrict === dist.district;
                                return (
                                    <Pressable
                                        key={dist.district}
                                        onPress={() => {
                                            setSelectedDistrict(dist.district);
                                            setDistrictModalOpen(false);
                                        }}
                                        style={[styles.modalRow, isActive && styles.modalRowActive]}
                                    >
                                        <View style={styles.modalDistLeft}>
                                            <Text style={[styles.modalRowText, isActive && styles.modalRowTextActive]}>{dist.districtGujarati || dist.district}</Text>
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
                                        <Text style={styles.modalDistCount}>{t("mandi.yardsCount", { count: dist.yardsCount })}</Text>
                                    </Pressable>
                                );
                            })}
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
        gap: SPACING.sm,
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
        fontSize: FONT_SIZES.lg + 2,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    headerSubtitle: {
        fontSize: 11.5,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    controlsWrap: {
        paddingHorizontal: SPACING.md,
        paddingTop: SPACING.sm,
        gap: SPACING.xs + 2,
        marginBottom: SPACING.xs,
    },
    segmentedTrack: {
        flexDirection: "row",
        backgroundColor: COLORS.surfaceMuted,
        borderRadius: RADIUS.md,
        padding: 3,
    },
    segmentBtn: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 8,
        borderRadius: RADIUS.sm,
    },
    segmentBtnActive: {
        backgroundColor: COLORS.surface,
        shadowColor: "#1F2937",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.08,
        shadowRadius: 2,
        elevation: 2,
    },
    segmentText: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    segmentTextActive: {
        color: COLORS.warning,
        fontWeight: "800",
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
    filterChipsRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    cropFiltersWrap: {
        gap: 4,
    },
    cropFilterHint: {
        fontSize: 11.5,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    categoryScroll: {
        gap: 6,
        paddingVertical: 2,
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
        maxWidth: 185,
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
    countPill: {
        marginLeft: "auto",
        backgroundColor: COLORS.surfaceMuted,
        borderRadius: RADIUS.pill,
        paddingHorizontal: 9,
        paddingVertical: 5,
    },
    countPillText: {
        fontSize: 11.5,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    tabPane: {
        flex: 1,
    },
    hiddenPane: {
        display: "none",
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
        fontSize: FONT_SIZES.lg,
        fontWeight: "800",
        color: COLORS.textPrimary,
        textAlign: "center",
    },
    emptySub: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.textSecondary,
        textAlign: "center",
    },
    listCard: {
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.lg,
        borderWidth: 1,
        borderColor: COLORS.border,
        paddingHorizontal: SPACING.md - 1,
        paddingVertical: SPACING.sm + 3,
        marginBottom: SPACING.xs + 4,
        shadowColor: "#1F2937",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.03,
        shadowRadius: 2,
        elevation: 1,
    },
    cardTopRow: {
        flexDirection: "row",
        alignItems: "stretch",
        gap: SPACING.sm + 2,
    },
    iconCircleAmber: {
        width: 40,
        height: 40,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.warningTint,
        alignItems: "center",
        justifyContent: "center",
        alignSelf: "center",
    },
    iconCircleGreen: {
        width: 40,
        height: 40,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.primaryTint,
        alignItems: "center",
        justifyContent: "center",
        alignSelf: "center",
    },
    cardMainCol: {
        flex: 1,
        justifyContent: "center",
        gap: 3,
    },
    cardTitleRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    cardTitle: {
        fontSize: 15,
        fontWeight: "800",
        color: COLORS.textPrimary,
        flexShrink: 1,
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
    myCropTag: {
        backgroundColor: COLORS.primaryTint,
        borderRadius: RADIUS.pill,
        paddingHorizontal: 6,
        paddingVertical: 1.5,
    },
    myCropText: {
        fontSize: 10,
        fontWeight: "800",
        color: COLORS.primary,
    },
    cardSubRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
    },
    cardSubText: {
        fontSize: 12,
        fontWeight: "600",
        color: COLORS.textSecondary,
        flexShrink: 1,
    },
    cardMetaRow: {
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 5,
        marginTop: 1,
    },
    metaChip: {
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
        backgroundColor: COLORS.slateTagBg,
        borderRadius: RADIUS.pill,
        paddingHorizontal: 7,
        paddingVertical: 1.5,
    },
    metaChipText: {
        fontSize: 10.5,
        fontWeight: "700",
        color: COLORS.slateTagText,
    },
    cardRightCol: {
        flexDirection: "column",
        alignItems: "flex-end",
        justifyContent: "space-between",
        paddingVertical: 1,
    },
    savePill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: COLORS.slateTagBg,
        borderWidth: 1,
        borderColor: COLORS.border,
        borderRadius: RADIUS.pill,
        paddingHorizontal: 7,
        paddingVertical: 3,
    },
    savePillActive: {
        backgroundColor: COLORS.warningTint,
        borderColor: "#FCD34D",
    },
    savePillText: {
        fontSize: 10.5,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    savePillTextActive: {
        color: COLORS.warning,
        fontWeight: "800",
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
        maxHeight: "72%",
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
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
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
    modalRowText: {
        fontSize: FONT_SIZES.sm + 1,
        fontWeight: "600",
        color: COLORS.textPrimary,
    },
    modalRowTextActive: {
        color: COLORS.warning,
        fontWeight: "800",
    },
    modalDistCount: {
        fontSize: 12,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
});
