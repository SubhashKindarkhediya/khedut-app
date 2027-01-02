import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, ChevronDown, LandPlot, Plus, Sprout, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { AppButton, AppCard, FadeInSlide, FarmYearSwitcher, ScreenWrapper } from "@/components/ui";
import { COLORS, CROP_STATUS, FONT_SIZES, RADIUS, ROUTES, SEASON_TYPE, SPACING, TOUCH_TARGET } from "@/constants";
import { CropCard } from "@/modules/farming/CropCard";
import { cropService, farmService } from "@/services";
import { useAppStore } from "@/store";
import { getOpenFarmsForYear } from "@/utils";

const SEASON_FILTERS: Array<"ALL" | SEASON_TYPE> = ["ALL", SEASON_TYPE.KHARIF, SEASON_TYPE.RABI, SEASON_TYPE.SUMMER, SEASON_TYPE.YEARLONG];
const STATUS_FILTERS: Array<"ALL" | CROP_STATUS> = ["ALL", CROP_STATUS.ACTIVE, CROP_STATUS.HARVESTED, CROP_STATUS.CLOSED];

export default function CropsListScreen() {
    const { t } = useTranslation();
    const activeFarmYear = useAppStore((state) => state.activeFarmYear);
    const params = useLocalSearchParams<{ defaultFarmId?: string; defaultSeasonType?: SEASON_TYPE }>();

    const initialSeason = params.defaultSeasonType && SEASON_FILTERS.includes(params.defaultSeasonType) ? params.defaultSeasonType : "ALL";
    const [selectedFarmId, setSelectedFarmId] = useState<string>(params.defaultFarmId || "ALL");
    const [selectedSeason, setSelectedSeason] = useState<"ALL" | SEASON_TYPE>(initialSeason);
    const [selectedStatus, setSelectedStatus] = useState<"ALL" | CROP_STATUS>("ALL");
    const [farmModalOpen, setFarmModalOpen] = useState(false);
    const [statusModalOpen, setStatusModalOpen] = useState(false);

    const { data: farms = [], refetch: refetchFarms } = useQuery({
        queryKey: ["farms"],
        queryFn: () => farmService.getAll(),
    });

    const {
        data: crops = [],
        isLoading: isLoadingCrops,
        refetch: refetchCrops,
        isRefetching: isRefetchingCrops,
    } = useQuery({
        queryKey: ["crops", activeFarmYear?.id],
        queryFn: () => cropService.getAll({ farmYearId: activeFarmYear?.id }),
        enabled: Boolean(activeFarmYear?.id),
    });

    const openFarms = useMemo(() => getOpenFarmsForYear(farms, activeFarmYear?.id, selectedFarmId !== "ALL" ? selectedFarmId : undefined), [farms, activeFarmYear?.id, selectedFarmId]);

    const farmNameById = useMemo(() => {
        const map = new Map<string, string>();
        for (const farm of farms) {
            map.set(farm.id, farm.name);
        }
        return map;
    }, [farms]);

    const filteredCrops = useMemo(() => {
        return crops.filter((crop) => {
            if (selectedFarmId !== "ALL" && crop.farmId !== selectedFarmId) {
                return false;
            }
            if (selectedSeason !== "ALL") {
                const cropSeasons = crop.seasons && crop.seasons.length > 0 ? crop.seasons : [crop.seasonType];
                if (!cropSeasons.includes(selectedSeason)) {
                    return false;
                }
            }
            if (selectedStatus !== "ALL" && crop.status !== selectedStatus) {
                return false;
            }
            return true;
        });
    }, [crops, selectedFarmId, selectedSeason, selectedStatus]);

    const selectedFarmLabel = selectedFarmId === "ALL" ? t("khetiHub.allFarms") : farmNameById.get(selectedFarmId) || t("khetiHub.allFarms");
    const selectedStatusLabel = selectedStatus === "ALL" ? t("crops.allStatusesFilter") : t(`crops.statuses.${selectedStatus}`);
    const hasActiveFilters = selectedFarmId !== "ALL" || selectedSeason !== "ALL" || selectedStatus !== "ALL";

    const clearAllFilters = () => {
        setSelectedFarmId("ALL");
        setSelectedSeason("ALL");
        setSelectedStatus("ALL");
    };

    const openCreateCrop = () => {
        router.push({
            pathname: ROUTES.FARMING_CROP_FORM,
            params: {
                ...(selectedFarmId !== "ALL" ? { defaultFarmId: selectedFarmId } : {}),
                ...(selectedSeason !== "ALL" ? { defaultSeasonType: selectedSeason } : {}),
            },
        });
    };

    return (
        <ScreenWrapper padded={false}>
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
                    <ArrowLeft size={22} color={COLORS.textPrimary} />
                </Pressable>
                <View style={styles.titleWrap}>
                    <Text style={styles.title} numberOfLines={1}>
                        {t("crops.tabCrops")}
                    </Text>
                </View>
                <FarmYearSwitcher />
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={styles.filterScrollContent}>
                {SEASON_FILTERS.map((seasonKey) => {
                    const isActive = selectedSeason === seasonKey;
                    return (
                        <Pressable key={seasonKey} onPress={() => setSelectedSeason(seasonKey)} style={[styles.filterChip, isActive && styles.filterChipActive]}>
                            <Text style={[styles.filterChipText, isActive && styles.filterChipTextActive]}>{t(`crops.seasons.${seasonKey}`)}</Text>
                        </Pressable>
                    );
                })}
            </ScrollView>

            <View style={styles.dropdownRow}>
                <Pressable onPress={() => setFarmModalOpen(true)} style={[styles.dropdownPill, selectedFarmId !== "ALL" && styles.dropdownPillActive]}>
                    <LandPlot size={14} color={selectedFarmId !== "ALL" ? COLORS.primary : COLORS.textSecondary} />
                    <Text style={[styles.dropdownPillText, selectedFarmId !== "ALL" && styles.dropdownPillTextActive]} numberOfLines={1}>
                        {selectedFarmLabel}
                    </Text>
                    <ChevronDown size={14} color={selectedFarmId !== "ALL" ? COLORS.primary : COLORS.textSecondary} />
                </Pressable>

                <Pressable onPress={() => setStatusModalOpen(true)} style={[styles.dropdownPill, selectedStatus !== "ALL" && styles.dropdownPillActive]}>
                    <Sprout size={14} color={selectedStatus !== "ALL" ? COLORS.primary : COLORS.textSecondary} />
                    <Text style={[styles.dropdownPillText, selectedStatus !== "ALL" && styles.dropdownPillTextActive]} numberOfLines={1}>
                        {selectedStatusLabel}
                    </Text>
                    <ChevronDown size={14} color={selectedStatus !== "ALL" ? COLORS.primary : COLORS.textSecondary} />
                </Pressable>
            </View>

            <View style={styles.subHeaderRow}>
                <View style={styles.leftMetaGroup}>
                    <View style={styles.countPill}>
                        <Text style={styles.countLabel}>{t("crops.totalCropsCount", { count: filteredCrops.length })}</Text>
                    </View>
                    {hasActiveFilters ? (
                        <Pressable onPress={clearAllFilters} style={styles.clearFilterPill} hitSlop={6}>
                            <X size={12} color={COLORS.primary} />
                            <Text style={styles.clearFilterText}>{t("actions.clear")}</Text>
                        </Pressable>
                    ) : null}
                </View>

                <Pressable onPress={openCreateCrop} style={styles.addBtn}>
                    <Plus size={16} color={COLORS.textOnPrimary} />
                    <Text style={styles.addBtnText}>{t("crops.addCrop")}</Text>
                </Pressable>
            </View>

            {isLoadingCrops ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={COLORS.primary} />
                </View>
            ) : (
                <FlatList
                    data={filteredCrops}
                    keyExtractor={(item) => item.id}
                    contentContainerStyle={styles.listContent}
                    onRefresh={() => {
                        void refetchFarms();
                        void refetchCrops();
                    }}
                    refreshing={isRefetchingCrops}
                    renderItem={({ item, index }) => (
                        <FadeInSlide delay={Math.min(index * 45, 220)} offsetY={10}>
                            <CropCard
                                crop={item}
                                farmName={farmNameById.get(item.farmId)}
                                onPress={() =>
                                    router.push({
                                        pathname: ROUTES.FARMING_CROP_FORM,
                                        params: { id: item.id },
                                    })
                                }
                                onStatusPress={() =>
                                    router.push({
                                        pathname: ROUTES.FARMING_CROP_FORM,
                                        params: { id: item.id, focusSection: "status" },
                                    })
                                }
                            />
                        </FadeInSlide>
                    )}
                    ListEmptyComponent={
                        <AppCard style={styles.emptyCard}>
                            <View style={styles.emptyIcon}>
                                <Sprout size={30} color={COLORS.primary} />
                            </View>
                            <Text style={styles.emptyTitle}>{t("crops.emptyTitle")}</Text>
                            <Text style={styles.emptySubtitle}>
                                {!activeFarmYear
                                    ? t("crops.needYearFirst")
                                    : farms.length === 0
                                      ? t("crops.needFarmFirst")
                                      : hasActiveFilters
                                        ? t("crops.emptyFilteredSubtitle")
                                        : t("crops.emptySubtitle")}
                            </Text>
                            {hasActiveFilters ? (
                                <AppButton title={t("actions.clear")} variant="outline" onPress={clearAllFilters} style={styles.emptyBtn} />
                            ) : activeFarmYear && farms.length > 0 ? (
                                <AppButton title={t("crops.addCrop")} onPress={openCreateCrop} style={styles.emptyBtn} />
                            ) : null}
                        </AppCard>
                    }
                />
            )}

            {/* Farm Filter Modal */}
            <Modal visible={farmModalOpen} transparent animationType="slide" onRequestClose={() => setFarmModalOpen(false)}>
                <View style={styles.modalBackdrop}>
                    <Pressable style={StyleSheet.absoluteFill} onPress={() => setFarmModalOpen(false)} />
                    <View style={styles.modalSheet}>
                        <View style={styles.dragHandle} />
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>{t("khetiHub.selectFarm")}</Text>
                            <Pressable onPress={() => setFarmModalOpen(false)} hitSlop={8}>
                                <X size={20} color={COLORS.textSecondary} />
                            </Pressable>
                        </View>

                        <FlatList
                            data={[{ id: "ALL", name: t("khetiHub.allFarms") }, ...openFarms.map((f) => ({ id: f.id, name: f.name }))]}
                            keyExtractor={(item) => item.id}
                            renderItem={({ item }) => {
                                const isSelected = selectedFarmId === item.id;
                                return (
                                    <Pressable
                                        onPress={() => {
                                            setSelectedFarmId(item.id);
                                            setFarmModalOpen(false);
                                        }}
                                        style={[styles.modalOption, isSelected && styles.modalOptionSelected]}
                                    >
                                        <View style={[styles.radioOuter, isSelected && styles.radioOuterSelected]}>{isSelected ? <View style={styles.radioInner} /> : null}</View>
                                        <Text style={[styles.modalOptionText, isSelected && styles.modalOptionTextSelected]}>{item.name}</Text>
                                    </Pressable>
                                );
                            }}
                        />
                    </View>
                </View>
            </Modal>

            {/* Status Filter Modal */}
            <Modal visible={statusModalOpen} transparent animationType="slide" onRequestClose={() => setStatusModalOpen(false)}>
                <View style={styles.modalBackdrop}>
                    <Pressable style={StyleSheet.absoluteFill} onPress={() => setStatusModalOpen(false)} />
                    <View style={styles.modalSheet}>
                        <View style={styles.dragHandle} />
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>{t("crops.selectStatusFilterTitle")}</Text>
                            <Pressable onPress={() => setStatusModalOpen(false)} hitSlop={8}>
                                <X size={20} color={COLORS.textSecondary} />
                            </Pressable>
                        </View>

                        <FlatList
                            data={STATUS_FILTERS}
                            keyExtractor={(item) => item}
                            renderItem={({ item }) => {
                                const isSelected = selectedStatus === item;
                                return (
                                    <Pressable
                                        onPress={() => {
                                            setSelectedStatus(item);
                                            setStatusModalOpen(false);
                                        }}
                                        style={[styles.modalOption, isSelected && styles.modalOptionSelected]}
                                    >
                                        <View style={[styles.radioOuter, isSelected && styles.radioOuterSelected]}>{isSelected ? <View style={styles.radioInner} /> : null}</View>
                                        <Text style={[styles.modalOptionText, isSelected && styles.modalOptionTextSelected]}>
                                            {item === "ALL" ? t("crops.allStatusesFilter") : t(`crops.statuses.${item}`)}
                                        </Text>
                                    </Pressable>
                                );
                            }}
                        />
                    </View>
                </View>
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
        marginBottom: SPACING.xs + 2,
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
    },
    title: {
        fontSize: FONT_SIZES.xl,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    filterScroll: {
        flexGrow: 0,
        marginBottom: SPACING.xs + 2,
    },
    filterScrollContent: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.xs,
        paddingHorizontal: SPACING.md,
    },
    filterChip: {
        paddingHorizontal: SPACING.md,
        paddingVertical: 6,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.surface,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    filterChipActive: {
        backgroundColor: COLORS.primaryTint,
        borderColor: COLORS.primary,
    },
    filterChipText: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    filterChipTextActive: {
        color: COLORS.primary,
        fontWeight: "700",
    },
    dropdownRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
        paddingHorizontal: SPACING.md,
        marginBottom: SPACING.sm,
    },
    dropdownPill: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        backgroundColor: COLORS.surface,
        borderWidth: 1,
        borderColor: COLORS.border,
        borderRadius: RADIUS.md,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 8,
    },
    dropdownPillActive: {
        backgroundColor: COLORS.primaryTint,
        borderColor: COLORS.primary,
    },
    dropdownPillText: {
        flex: 1,
        fontSize: FONT_SIZES.xs + 1,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    dropdownPillTextActive: {
        color: COLORS.primary,
        fontWeight: "700",
    },
    subHeaderRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: SPACING.md,
        paddingBottom: SPACING.sm,
        gap: SPACING.sm,
    },
    leftMetaGroup: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.xs + 2,
    },
    countPill: {
        backgroundColor: COLORS.surfaceMuted,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 5,
        borderRadius: RADIUS.pill,
    },
    countLabel: {
        fontSize: FONT_SIZES.xs + 1,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    clearFilterPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
        backgroundColor: COLORS.primaryTint,
        paddingHorizontal: SPACING.sm,
        paddingVertical: 4,
        borderRadius: RADIUS.pill,
    },
    clearFilterText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.primary,
    },
    addBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: COLORS.primary,
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.sm,
        borderRadius: RADIUS.pill,
    },
    addBtnText: {
        color: COLORS.textOnPrimary,
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
    },
    listContent: {
        paddingHorizontal: SPACING.md,
        paddingBottom: SPACING.xxl,
    },
    center: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    emptyCard: {
        alignItems: "center",
        paddingVertical: SPACING.xl,
        marginTop: SPACING.md,
    },
    emptyIcon: {
        width: 56,
        height: 56,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.primaryTint,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: SPACING.md,
    },
    emptyTitle: {
        fontSize: FONT_SIZES.lg,
        fontWeight: "800",
        color: COLORS.textPrimary,
        textAlign: "center",
        marginBottom: SPACING.xs,
    },
    emptySubtitle: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.textSecondary,
        textAlign: "center",
        lineHeight: 20,
        marginBottom: SPACING.md,
    },
    emptyBtn: {
        alignSelf: "stretch",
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
        paddingHorizontal: SPACING.lg,
        paddingBottom: SPACING.xl,
        maxHeight: "70%",
    },
    dragHandle: {
        width: 40,
        height: 4,
        borderRadius: 2,
        backgroundColor: COLORS.border,
        alignSelf: "center",
        marginTop: SPACING.sm,
        marginBottom: SPACING.md,
    },
    modalHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: SPACING.md,
    },
    modalTitle: {
        fontSize: FONT_SIZES.lg,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    modalOption: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm + 2,
        paddingVertical: SPACING.md - 2,
        paddingHorizontal: SPACING.sm,
        borderRadius: RADIUS.md,
    },
    modalOptionSelected: {
        backgroundColor: COLORS.primaryTint,
    },
    radioOuter: {
        width: 18,
        height: 18,
        borderRadius: 9,
        borderWidth: 2,
        borderColor: COLORS.border,
        alignItems: "center",
        justifyContent: "center",
    },
    radioOuterSelected: {
        borderColor: COLORS.primary,
    },
    radioInner: {
        width: 9,
        height: 9,
        borderRadius: 4.5,
        backgroundColor: COLORS.primary,
    },
    modalOptionText: {
        fontSize: FONT_SIZES.md,
        fontWeight: "600",
        color: COLORS.textPrimary,
        flex: 1,
    },
    modalOptionTextSelected: {
        color: COLORS.primary,
        fontWeight: "700",
    },
});
