import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, ChevronDown, LandPlot, Plus, Search, Tag, Wallet, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { AppButton, AppCard, FadeInSlide, FarmYearSwitcher, ScreenWrapper, VoiceMicButton } from "@/components/ui";
import { COLORS, FONT_SIZES, INCOME_CATEGORY, PAYMENT_DIRECTION, PAYMENT_STATUS, PAYMENT_TARGET_TYPE, RADIUS, ROUTES, SPACING, TOUCH_TARGET } from "@/constants";
import { IncomeCard } from "@/modules/farming/IncomeCard";
import { PaymentModal } from "@/modules/farming/PaymentModal";
import { farmService, incomeService } from "@/services";
import { useAppStore } from "@/store";
import type { IIncome } from "@/types";
import { extractApiErrorMessage, formatRupees } from "@/utils";

const CATEGORY_OPTIONS: Array<"ALL" | INCOME_CATEGORY> = [
    "ALL",
    INCOME_CATEGORY.CROP_SALE,
    INCOME_CATEGORY.BY_PRODUCT,
    INCOME_CATEGORY.GOVT_SUBSIDY,
    INCOME_CATEGORY.INSURANCE,
    INCOME_CATEGORY.RENT_OUT,
    INCOME_CATEGORY.OTHER,
];

const STATUS_FILTERS: Array<"ALL" | PAYMENT_STATUS> = ["ALL", PAYMENT_STATUS.UNPAID, PAYMENT_STATUS.PARTIAL, PAYMENT_STATUS.PAID];

export default function IncomesListScreen() {
    const { t } = useTranslation();
    const activeFarmYear = useAppStore((state) => state.activeFarmYear);
    const { defaultFarmId } = useLocalSearchParams<{ defaultFarmId?: string }>();

    const [selectedFarmId, setSelectedFarmId] = useState<string>(defaultFarmId || "ALL");
    const [selectedCategory, setSelectedCategory] = useState<"ALL" | INCOME_CATEGORY>("ALL");
    const [selectedStatus, setSelectedStatus] = useState<"ALL" | PAYMENT_STATUS>("ALL");
    const [searchText, setSearchText] = useState("");

    const [farmModalOpen, setFarmModalOpen] = useState(false);
    const [categoryModalOpen, setCategoryModalOpen] = useState(false);
    const [receivingIncome, setReceivingIncome] = useState<IIncome | null>(null);

    const { data: farms = [] } = useQuery({
        queryKey: ["farms"],
        queryFn: () => farmService.getAll(),
    });

    const {
        data: incomes = [],
        isLoading,
        isError,
        error,
        refetch,
        isRefetching,
    } = useQuery({
        queryKey: ["incomes", activeFarmYear?.id],
        queryFn: () => incomeService.getAll({ farmYearId: activeFarmYear?.id }),
        enabled: Boolean(activeFarmYear?.id),
    });

    const farmNameById = useMemo(() => new Map(farms.map((f) => [f.id, f.name])), [farms]);

    const filteredIncomes = useMemo(() => {
        const q = searchText.trim().toLowerCase();
        return incomes.filter((inc) => {
            if (selectedFarmId !== "ALL") {
                const matchesFarm = inc.farmId === selectedFarmId || Boolean(inc.allocations?.some((a) => a.farmId === selectedFarmId));
                if (!matchesFarm) {
                    return false;
                }
            }
            if (selectedCategory !== "ALL" && inc.category !== selectedCategory) {
                return false;
            }
            if (selectedStatus !== "ALL" && inc.paymentStatus !== selectedStatus) {
                return false;
            }
            if (q) {
                const matchTitle = inc.title.toLowerCase().includes(q);
                const matchBuyer = (inc.contact?.name || "").toLowerCase().includes(q);
                const matchNotes = (inc.notes || "").toLowerCase().includes(q);
                const matchFarm = (inc.farm?.name || "").toLowerCase().includes(q);
                const matchCrop = (inc.allocations || []).some((a) => (a.crop?.cropName || "").toLowerCase().includes(q));
                if (!matchTitle && !matchBuyer && !matchNotes && !matchFarm && !matchCrop) {
                    return false;
                }
            }
            return true;
        });
    }, [incomes, selectedFarmId, selectedCategory, selectedStatus, searchText]);

    const summary = useMemo(() => {
        let totalPaise = 0;
        let receivedPaise = 0;
        let pendingPaise = 0;
        for (const inc of filteredIncomes) {
            totalPaise += Math.round(Number(inc.totalAmount || 0) * 100);
            receivedPaise += Math.round(Number(inc.receivedAmount || 0) * 100);
            pendingPaise += Math.round(Number(inc.pendingAmount || 0) * 100);
        }
        return {
            total: totalPaise / 100,
            received: receivedPaise / 100,
            pending: pendingPaise / 100,
        };
    }, [filteredIncomes]);

    const selectedFarmLabel = selectedFarmId === "ALL" ? t("incomes.allCategories") : farmNameById.get(selectedFarmId) || t("incomes.allCategories");
    const selectedCategoryLabel = selectedCategory === "ALL" ? t("incomes.allCategories") : t(`incomes.categories.${selectedCategory}`);
    const hasActiveFilters = selectedFarmId !== "ALL" || selectedCategory !== "ALL" || selectedStatus !== "ALL" || searchText.trim().length > 0;

    const clearAllFilters = () => {
        setSelectedFarmId("ALL");
        setSelectedCategory("ALL");
        setSelectedStatus("ALL");
        setSearchText("");
    };

    const openCreateIncome = () => {
        router.push({
            pathname: ROUTES.FARMING_INCOME_FORM,
            params: {
                ...(selectedFarmId !== "ALL" ? { defaultFarmId: selectedFarmId } : {}),
                ...(selectedCategory !== "ALL" ? { defaultCategory: selectedCategory } : {}),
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
                        {t("incomes.title")}
                    </Text>
                </View>
                <FarmYearSwitcher />
            </View>

            <View style={styles.summaryStrip}>
                <View style={styles.summaryCol}>
                    <Text style={styles.summaryLabel}>{t("incomes.totalLabel")}</Text>
                    <Text style={styles.summaryValue} numberOfLines={1}>
                        {formatRupees(summary.total)}
                    </Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryCol}>
                    <Text style={styles.summaryLabel}>{t("incomes.receivedLabel")}</Text>
                    <Text style={[styles.summaryValue, { color: COLORS.success }]} numberOfLines={1}>
                        {formatRupees(summary.received)}
                    </Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryCol}>
                    <Text style={styles.summaryLabel}>{t("incomes.pendingLabel")}</Text>
                    <Text style={[styles.summaryValue, { color: summary.pending > 0 ? COLORS.warning : COLORS.textSecondary }]} numberOfLines={1}>
                        {formatRupees(summary.pending)}
                    </Text>
                </View>
            </View>

            <View style={styles.filtersContainer}>
                <View style={styles.searchBar}>
                    <Search size={17} color={COLORS.textMuted} />
                    <TextInput style={styles.searchInput} value={searchText} onChangeText={setSearchText} placeholder={t("incomes.searchPlaceholder")} placeholderTextColor={COLORS.textMuted} />
                    {searchText ? (
                        <Pressable onPress={() => setSearchText("")} hitSlop={8}>
                            <X size={16} color={COLORS.textMuted} />
                        </Pressable>
                    ) : null}
                    <VoiceMicButton value={searchText} onChangeText={setSearchText} />
                </View>

                <View style={styles.pickerRow}>
                    <Pressable onPress={() => setFarmModalOpen(true)} style={[styles.pickerTrigger, selectedFarmId !== "ALL" && styles.pickerTriggerActive]}>
                        <LandPlot size={15} color={selectedFarmId !== "ALL" ? COLORS.primary : COLORS.textSecondary} />
                        <Text style={[styles.pickerText, selectedFarmId !== "ALL" && styles.pickerTextActive]} numberOfLines={1}>
                            {t("khetiHub.farmFilterLabel")}: {selectedFarmLabel}
                        </Text>
                        <ChevronDown size={16} color={selectedFarmId !== "ALL" ? COLORS.primary : COLORS.textSecondary} />
                    </Pressable>

                    <Pressable onPress={() => setCategoryModalOpen(true)} style={[styles.pickerTrigger, selectedCategory !== "ALL" && styles.pickerTriggerActive]}>
                        <Tag size={15} color={selectedCategory !== "ALL" ? COLORS.primary : COLORS.textSecondary} />
                        <Text style={[styles.pickerText, selectedCategory !== "ALL" && styles.pickerTextActive]} numberOfLines={1}>
                            {selectedCategoryLabel}
                        </Text>
                        <ChevronDown size={16} color={selectedCategory !== "ALL" ? COLORS.primary : COLORS.textSecondary} />
                    </Pressable>
                </View>

                <View style={styles.statusSegmentedTrack}>
                    {STATUS_FILTERS.map((st) => {
                        const isActive = selectedStatus === st;
                        return (
                            <Pressable key={st} onPress={() => setSelectedStatus(st)} style={[styles.statusTab, isActive && styles.statusTabActive]}>
                                <Text style={[styles.statusTabText, isActive && styles.statusTabTextActive]} numberOfLines={1}>
                                    {st === "ALL" ? t("incomes.allCategories") : t(`incomes.statuses.${st}`)}
                                </Text>
                            </Pressable>
                        );
                    })}
                </View>
            </View>

            <View style={styles.subHeaderRow}>
                <View style={styles.countGroup}>
                    <View style={styles.countPill}>
                        <Text style={styles.countLabel}>{t("incomes.totalCount", { count: filteredIncomes.length })}</Text>
                    </View>
                    {hasActiveFilters ? (
                        <Pressable onPress={clearAllFilters} hitSlop={6}>
                            <Text style={styles.clearFiltersLink}>{t("actions.clear")}</Text>
                        </Pressable>
                    ) : null}
                </View>
                <Pressable onPress={openCreateIncome} style={styles.addBtn}>
                    <Plus size={16} color={COLORS.textOnPrimary} />
                    <Text style={styles.addBtnText}>{t("incomes.addIncome")}</Text>
                </Pressable>
            </View>

            {isLoading ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={COLORS.primary} />
                </View>
            ) : isError ? (
                <View style={styles.errorContainer}>
                    <AppCard style={styles.emptyCard}>
                        <Text style={styles.emptyTitle}>{t("common.error")}</Text>
                        <Text style={styles.emptySubtitle}>{extractApiErrorMessage(error)}</Text>
                        <AppButton title={t("common.retry")} onPress={() => void refetch()} style={styles.emptyBtn} />
                    </AppCard>
                </View>
            ) : (
                <FlatList
                    data={filteredIncomes}
                    keyExtractor={(item) => item.id}
                    contentContainerStyle={styles.listContent}
                    onRefresh={() => {
                        void refetch();
                    }}
                    refreshing={isRefetching}
                    renderItem={({ item, index }) => (
                        <FadeInSlide delay={Math.min(index * 40, 200)} offsetY={10}>
                            <IncomeCard
                                income={item}
                                onPress={() =>
                                    router.push({
                                        pathname: ROUTES.FARMING_INCOME_DETAIL,
                                        params: { id: item.id },
                                    })
                                }
                                onReceivePress={Number(item.pendingAmount || 0) > 0 ? () => setReceivingIncome(item) : undefined}
                            />
                        </FadeInSlide>
                    )}
                    ListEmptyComponent={
                        <AppCard style={styles.emptyCard}>
                            <View style={styles.emptyIcon}>
                                <Wallet size={30} color={COLORS.success} />
                            </View>
                            <Text style={styles.emptyTitle}>{t("incomes.emptyTitle")}</Text>
                            <Text style={styles.emptySubtitle}>{t("incomes.emptySubtitle")}</Text>
                            {hasActiveFilters ? (
                                <AppButton title={t("actions.clear")} onPress={clearAllFilters} variant="outline" style={styles.emptyBtn} />
                            ) : (
                                <AppButton title={t("incomes.addIncome")} onPress={openCreateIncome} style={styles.emptyBtn} />
                            )}
                        </AppCard>
                    }
                />
            )}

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
                            data={[{ id: "ALL", name: t("khetiHub.allFarms") }, ...farms.map((f) => ({ id: f.id, name: f.name }))]}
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

            <Modal visible={categoryModalOpen} transparent animationType="slide" onRequestClose={() => setCategoryModalOpen(false)}>
                <View style={styles.modalBackdrop}>
                    <Pressable style={StyleSheet.absoluteFill} onPress={() => setCategoryModalOpen(false)} />
                    <View style={styles.modalSheet}>
                        <View style={styles.dragHandle} />
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>{t("incomes.categoryLabel").replace(/\s*\*$/, "")}</Text>
                            <Pressable onPress={() => setCategoryModalOpen(false)} hitSlop={8}>
                                <X size={20} color={COLORS.textSecondary} />
                            </Pressable>
                        </View>

                        <FlatList
                            data={CATEGORY_OPTIONS}
                            keyExtractor={(item) => item}
                            renderItem={({ item }) => {
                                const isSelected = selectedCategory === item;
                                return (
                                    <Pressable
                                        onPress={() => {
                                            setSelectedCategory(item);
                                            setCategoryModalOpen(false);
                                        }}
                                        style={[styles.modalOption, isSelected && styles.modalOptionSelected]}
                                    >
                                        <View style={[styles.radioOuter, isSelected && styles.radioOuterSelected]}>{isSelected ? <View style={styles.radioInner} /> : null}</View>
                                        <Text style={[styles.modalOptionText, isSelected && styles.modalOptionTextSelected]}>
                                            {item === "ALL" ? t("incomes.allCategories") : t(`incomes.categories.${item}`)}
                                        </Text>
                                    </Pressable>
                                );
                            }}
                        />
                    </View>
                </View>
            </Modal>

            {receivingIncome ? (
                <PaymentModal
                    visible={Boolean(receivingIncome)}
                    onClose={() => setReceivingIncome(null)}
                    targetType={PAYMENT_TARGET_TYPE.INCOME}
                    direction={PAYMENT_DIRECTION.IN}
                    targetId={receivingIncome.id}
                    title={receivingIncome.title}
                    maxAmount={Number(receivingIncome.pendingAmount || 0)}
                    farmYearId={receivingIncome.farmYearId}
                    farmId={receivingIncome.farmId}
                />
            ) : null}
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
        marginBottom: SPACING.xs,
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
    summaryStrip: {
        flexDirection: "row",
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.md + 2,
        borderWidth: 1,
        borderColor: COLORS.border,
        marginHorizontal: SPACING.md,
        marginTop: SPACING.xs,
        marginBottom: SPACING.xs + 2,
        paddingVertical: SPACING.sm,
    },
    summaryCol: {
        flex: 1,
        alignItems: "center",
        paddingHorizontal: 4,
    },
    summaryDivider: {
        width: 1,
        backgroundColor: COLORS.surfaceMuted,
    },
    summaryLabel: {
        fontSize: 11,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    summaryValue: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "800",
        color: COLORS.textPrimary,
        marginTop: 2,
    },
    filtersContainer: {
        paddingHorizontal: SPACING.md,
        gap: SPACING.xs + 2,
        marginBottom: SPACING.xs,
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
        height: 40,
    },
    searchInput: {
        flex: 1,
        fontSize: FONT_SIZES.sm,
        color: COLORS.textPrimary,
    },
    pickerRow: {
        flexDirection: "row",
        gap: SPACING.xs + 2,
    },
    pickerTrigger: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.md,
        borderWidth: 1,
        borderColor: COLORS.border,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 7,
    },
    pickerTriggerActive: {
        backgroundColor: COLORS.primaryTint,
        borderColor: COLORS.primary,
    },
    pickerText: {
        flex: 1,
        fontSize: FONT_SIZES.xs + 1,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    pickerTextActive: {
        color: COLORS.primary,
    },
    statusSegmentedTrack: {
        flexDirection: "row",
        backgroundColor: COLORS.surfaceMuted,
        borderRadius: RADIUS.md,
        padding: 3,
    },
    statusTab: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 5.5,
        borderRadius: RADIUS.sm,
    },
    statusTabActive: {
        backgroundColor: COLORS.surface,
        shadowColor: "#1F2937",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.08,
        shadowRadius: 2,
        elevation: 2,
    },
    statusTabText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    statusTabTextActive: {
        color: COLORS.primary,
        fontWeight: "800",
    },
    subHeaderRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.xs + 2,
    },
    countGroup: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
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
    clearFiltersLink: {
        fontSize: FONT_SIZES.xs + 1,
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
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textOnPrimary,
    },
    center: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    errorContainer: {
        padding: SPACING.md,
    },
    listContent: {
        paddingHorizontal: SPACING.md,
        paddingBottom: SPACING.xxl,
    },
    emptyCard: {
        alignItems: "center",
        paddingVertical: SPACING.xl,
        marginTop: SPACING.md,
    },
    emptyIcon: {
        width: 58,
        height: 58,
        borderRadius: 29,
        backgroundColor: COLORS.successTint,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: SPACING.md,
    },
    emptyTitle: {
        fontSize: FONT_SIZES.lg,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    emptySubtitle: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.textSecondary,
        textAlign: "center",
        marginTop: 6,
        lineHeight: 20,
    },
    emptyBtn: {
        marginTop: SPACING.lg,
        minWidth: 190,
    },
    modalBackdrop: {
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.45)",
        justifyContent: "flex-end",
    },
    modalSheet: {
        backgroundColor: COLORS.surface,
        borderTopLeftRadius: RADIUS.xl,
        borderTopRightRadius: RADIUS.xl,
        maxHeight: "72%",
        paddingBottom: SPACING.lg,
    },
    dragHandle: {
        width: 40,
        height: 4,
        borderRadius: 2,
        backgroundColor: COLORS.border,
        alignSelf: "center",
        marginTop: SPACING.sm,
    },
    modalHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: SPACING.lg,
        paddingVertical: SPACING.md,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.surfaceMuted,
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
        paddingHorizontal: SPACING.lg,
        paddingVertical: SPACING.md,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.surfaceMuted,
    },
    modalOptionSelected: {
        backgroundColor: COLORS.primaryTint,
    },
    radioOuter: {
        width: 20,
        height: 20,
        borderRadius: 10,
        borderWidth: 2,
        borderColor: COLORS.border,
        alignItems: "center",
        justifyContent: "center",
    },
    radioOuterSelected: {
        borderColor: COLORS.primary,
    },
    radioInner: {
        width: 10,
        height: 10,
        borderRadius: 5,
        backgroundColor: COLORS.primary,
    },
    modalOptionText: {
        flex: 1,
        fontSize: FONT_SIZES.md,
        fontWeight: "600",
        color: COLORS.textPrimary,
    },
    modalOptionTextSelected: {
        color: COLORS.primary,
        fontWeight: "800",
    },
});
