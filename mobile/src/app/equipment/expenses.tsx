import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, ChevronDown, Plus, Search, SlidersHorizontal, Tag, Tractor, Wrench, X } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { AppButton, AppCard, FadeInSlide, FarmYearSwitcher, ScreenWrapper, ViewingOldYearBanner, VoiceMicButton } from "@/components/ui";
import { COLORS, EQUIPMENT_EXPENSE_CATEGORY, FONT_SIZES, PAYMENT_DIRECTION, PAYMENT_STATUS, PAYMENT_TARGET_TYPE, RADIUS, ROUTES, SPACING, TOUCH_TARGET } from "@/constants";
import { EquipmentExpenseCard } from "@/modules/equipment/EquipmentExpenseCard";
import { PaymentModal } from "@/modules/farming/PaymentModal";
import { equipmentExpenseService, equipmentService } from "@/services";
import { useAppStore } from "@/store";
import type { IEquipmentExpense } from "@/types";
import { formatRupees } from "@/utils";

const CATEGORIES_FILTER: ("ALL" | EQUIPMENT_EXPENSE_CATEGORY)[] = [
    "ALL",
    EQUIPMENT_EXPENSE_CATEGORY.DIESEL,
    EQUIPMENT_EXPENSE_CATEGORY.REPAIR,
    EQUIPMENT_EXPENSE_CATEGORY.SERVICE,
    EQUIPMENT_EXPENSE_CATEGORY.PARTS,
    EQUIPMENT_EXPENSE_CATEGORY.TYRE,
    EQUIPMENT_EXPENSE_CATEGORY.INSURANCE,
    EQUIPMENT_EXPENSE_CATEGORY.DRIVER_SALARY,
    EQUIPMENT_EXPENSE_CATEGORY.OTHER,
];

export default function EquipmentExpensesListScreen() {
    const { t } = useTranslation();
    const { equipmentId: initialEquipmentId } = useLocalSearchParams<{ equipmentId?: string }>();
    const activeFarmYear = useAppStore((state) => state.activeFarmYear);

    const [selectedEquipmentId, setSelectedEquipmentId] = useState<string>(initialEquipmentId || "");
    const [selectedCategory, setSelectedCategory] = useState<"ALL" | EQUIPMENT_EXPENSE_CATEGORY>("ALL");
    const [searchQuery, setSearchQuery] = useState("");
    const [equipmentModalOpen, setEquipmentModalOpen] = useState(false);
    const [categoryModalOpen, setCategoryModalOpen] = useState(false);
    const [selectedExpenseForPay, setSelectedExpenseForPay] = useState<IEquipmentExpense | null>(null);

    useEffect(() => {
        if (initialEquipmentId) {
            setSelectedEquipmentId(initialEquipmentId);
        }
    }, [initialEquipmentId]);

    const { data: equipments = [] } = useQuery({
        queryKey: ["equipments"],
        queryFn: () => equipmentService.getAll(),
    });

    const {
        data: expenses = [],
        isLoading,
        refetch,
        isRefetching,
    } = useQuery({
        queryKey: ["equipmentExpenses", activeFarmYear?.id, selectedEquipmentId, selectedCategory],
        queryFn: () =>
            equipmentExpenseService.getAll({
                ...(activeFarmYear?.id ? { farmYearId: activeFarmYear.id } : {}),
                ...(selectedEquipmentId ? { equipmentId: selectedEquipmentId } : {}),
                ...(selectedCategory !== "ALL" ? { category: selectedCategory } : {}),
            }),
    });

    const equipmentNameById = useMemo(() => new Map(equipments.map((e) => [e.id, e.name])), [equipments]);

    const filteredExpenses = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) {
            return expenses;
        }
        return expenses.filter((e) => e.title.toLowerCase().includes(q) || (e.contact?.name || "").toLowerCase().includes(q) || (e.equipment?.name || "").toLowerCase().includes(q));
    }, [expenses, searchQuery]);

    const summary = useMemo(() => {
        return filteredExpenses.reduce(
            (acc, e) => {
                acc.total += Number(e.totalAmount || 0);
                acc.paid += Number(e.paidAmount || 0);
                acc.pending += Number(e.pendingAmount || 0);
                return acc;
            },
            { total: 0, paid: 0, pending: 0 },
        );
    }, [filteredExpenses]);

    const selectedEquipmentLabel = selectedEquipmentId ? equipmentNameById.get(selectedEquipmentId) || t("equipment.allEquipments") : t("equipment.allEquipments");
    const selectedCategoryLabel = selectedCategory === "ALL" ? t("common.all") : t(`equipment.expenseCategories.${selectedCategory}`);
    const hasActiveFilters = Boolean(selectedEquipmentId) || selectedCategory !== "ALL" || searchQuery.trim().length > 0;

    const clearAllFilters = () => {
        setSelectedEquipmentId("");
        setSelectedCategory("ALL");
        setSearchQuery("");
    };

    const openCreateExpense = () => {
        router.push(selectedEquipmentId ? { pathname: ROUTES.EQUIPMENT_EXPENSE_FORM, params: { equipmentId: selectedEquipmentId } } : ROUTES.EQUIPMENT_EXPENSE_FORM);
    };

    return (
        <ScreenWrapper padded={false}>
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
                    <ArrowLeft size={22} color={COLORS.textPrimary} />
                </Pressable>
                <View style={styles.titleWrap}>
                    <Text style={styles.headerTitle} numberOfLines={1}>
                        {t("equipment.expensesTitle")}
                    </Text>
                </View>
                <FarmYearSwitcher />
            </View>

            <ViewingOldYearBanner />

            <View style={styles.summaryStrip}>
                <View style={styles.summaryCol}>
                    <Text style={styles.summaryLabel}>{t("equipment.totalExpense")}</Text>
                    <Text style={[styles.summaryValue, { color: COLORS.danger }]} numberOfLines={1}>
                        {formatRupees(summary.total)}
                    </Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryCol}>
                    <Text style={styles.summaryLabel}>{t("expenses.paidLabel")}</Text>
                    <Text style={[styles.summaryValue, { color: COLORS.success }]} numberOfLines={1}>
                        {formatRupees(summary.paid)}
                    </Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryCol}>
                    <Text style={styles.summaryLabel}>{t("expenses.pendingLabel")}</Text>
                    <Text style={[styles.summaryValue, { color: summary.pending > 0 ? COLORS.warning : COLORS.textSecondary }]} numberOfLines={1}>
                        {formatRupees(summary.pending)}
                    </Text>
                </View>
            </View>

            <View style={styles.filtersContainer}>
                <View style={styles.searchBar}>
                    <Search size={17} color={COLORS.textMuted} />
                    <TextInput value={searchQuery} onChangeText={setSearchQuery} placeholder={t("actions.search")} placeholderTextColor={COLORS.textMuted} style={styles.searchInput} />
                    {searchQuery ? (
                        <Pressable onPress={() => setSearchQuery("")} hitSlop={8}>
                            <X size={16} color={COLORS.textMuted} />
                        </Pressable>
                    ) : null}
                    <VoiceMicButton value={searchQuery} onChangeText={setSearchQuery} />
                </View>

                <View style={styles.filterHintRow}>
                    <SlidersHorizontal size={12} color={COLORS.textSecondary} />
                    <Text style={styles.filterHintText}>{t("equipment.expensesFilterHint")}</Text>
                </View>

                <View style={styles.pickerRow}>
                    {equipments.length > 1 ? (
                        <Pressable onPress={() => setEquipmentModalOpen(true)} style={[styles.pickerTrigger, Boolean(selectedEquipmentId) && styles.pickerTriggerActive]}>
                            <Tractor size={15} color={selectedEquipmentId ? COLORS.equipmentPrimary : COLORS.textSecondary} />
                            <Text style={[styles.pickerText, Boolean(selectedEquipmentId) && styles.pickerTextActive]} numberOfLines={1}>
                                {selectedEquipmentLabel}
                            </Text>
                            <ChevronDown size={16} color={selectedEquipmentId ? COLORS.equipmentPrimary : COLORS.textSecondary} />
                        </Pressable>
                    ) : null}

                    <Pressable onPress={() => setCategoryModalOpen(true)} style={[styles.pickerTrigger, selectedCategory !== "ALL" && styles.pickerTriggerActive]}>
                        <Tag size={15} color={selectedCategory !== "ALL" ? COLORS.equipmentPrimary : COLORS.textSecondary} />
                        <Text style={[styles.pickerText, selectedCategory !== "ALL" && styles.pickerTextActive]} numberOfLines={1}>
                            {selectedCategoryLabel}
                        </Text>
                        <ChevronDown size={16} color={selectedCategory !== "ALL" ? COLORS.equipmentPrimary : COLORS.textSecondary} />
                    </Pressable>
                </View>
            </View>

            <View style={styles.subHeaderRow}>
                <View style={styles.countGroup}>
                    <View style={styles.countPill}>
                        <Text style={styles.countLabel}>{t("equipment.expensesCountLabel", { count: filteredExpenses.length })}</Text>
                    </View>
                    {hasActiveFilters ? (
                        <Pressable onPress={clearAllFilters} hitSlop={6}>
                            <Text style={styles.clearFiltersLink}>{t("actions.clear")}</Text>
                        </Pressable>
                    ) : null}
                </View>
                <Pressable onPress={openCreateExpense} style={styles.addBtn} hitSlop={6}>
                    <Plus size={16} color={COLORS.textOnPrimary} />
                    <Text style={styles.addBtnText}>{t("equipment.addExpense")}</Text>
                </Pressable>
            </View>

            {isLoading ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={COLORS.equipmentPrimary} />
                </View>
            ) : (
                <FlatList
                    data={filteredExpenses}
                    keyExtractor={(item) => item.id}
                    contentContainerStyle={filteredExpenses.length === 0 ? styles.emptyContainer : styles.listContent}
                    refreshing={isRefetching}
                    onRefresh={() => void refetch()}
                    showsVerticalScrollIndicator={false}
                    renderItem={({ item, index }) => (
                        <FadeInSlide delay={Math.min(index * 35, 180)} offsetY={8}>
                            <EquipmentExpenseCard
                                expense={item}
                                onPress={() => router.push({ pathname: ROUTES.EQUIPMENT_EXPENSE_DETAIL, params: { id: item.id } })}
                                onPayPress={Number(item.pendingAmount || 0) > 0 && item.paymentStatus !== PAYMENT_STATUS.PAID ? () => setSelectedExpenseForPay(item) : undefined}
                            />
                        </FadeInSlide>
                    )}
                    ListEmptyComponent={
                        <AppCard style={styles.emptyCard}>
                            <View style={styles.emptyIconBox}>
                                <Wrench size={28} color={COLORS.danger} />
                            </View>
                            <Text style={styles.emptyTitle}>{t("equipment.expensesEmptyTitle")}</Text>
                            <Text style={styles.emptySub}>{t("equipment.expensesEmptySub")}</Text>
                            <AppButton title={`+ ${t("equipment.addExpense")}`} onPress={openCreateExpense} primaryColor={COLORS.equipmentPrimary} />
                        </AppCard>
                    }
                />
            )}

            <Modal visible={equipmentModalOpen} transparent animationType="slide" onRequestClose={() => setEquipmentModalOpen(false)}>
                <View style={styles.modalBackdrop}>
                    <Pressable style={StyleSheet.absoluteFill} onPress={() => setEquipmentModalOpen(false)} />
                    <View style={styles.modalSheet}>
                        <View style={styles.dragHandle} />
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>{t("equipment.selectEquipment").replace(/\s*\*$/, "")}</Text>
                            <Pressable onPress={() => setEquipmentModalOpen(false)} hitSlop={8}>
                                <X size={20} color={COLORS.textSecondary} />
                            </Pressable>
                        </View>

                        <FlatList
                            data={[{ id: "", name: t("equipment.allEquipments") }, ...equipments.map((e) => ({ id: e.id, name: e.name }))]}
                            keyExtractor={(item) => item.id || "ALL"}
                            renderItem={({ item }) => {
                                const isSelected = selectedEquipmentId === item.id;
                                return (
                                    <Pressable
                                        onPress={() => {
                                            setSelectedEquipmentId(item.id);
                                            setEquipmentModalOpen(false);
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
                            <Text style={styles.modalTitle}>{t("equipment.expenseCategoryLabel").replace(/\s*\*$/, "")}</Text>
                            <Pressable onPress={() => setCategoryModalOpen(false)} hitSlop={8}>
                                <X size={20} color={COLORS.textSecondary} />
                            </Pressable>
                        </View>

                        <FlatList
                            data={CATEGORIES_FILTER}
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
                                            {item === "ALL" ? t("common.all") : t(`equipment.expenseCategories.${item}`)}
                                        </Text>
                                    </Pressable>
                                );
                            }}
                        />
                    </View>
                </View>
            </Modal>

            {selectedExpenseForPay ? (
                <PaymentModal
                    visible={Boolean(selectedExpenseForPay)}
                    onClose={() => setSelectedExpenseForPay(null)}
                    targetType={PAYMENT_TARGET_TYPE.EQUIPMENT_EXPENSE}
                    targetId={selectedExpenseForPay.id}
                    title={selectedExpenseForPay.title}
                    maxAmount={Number(selectedExpenseForPay.pendingAmount || 0)}
                    farmYearId={activeFarmYear?.id}
                    direction={PAYMENT_DIRECTION.OUT}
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
    headerTitle: {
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
    filterHintRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        paddingHorizontal: 2,
    },
    filterHintText: {
        fontSize: 11.5,
        fontWeight: "600",
        color: COLORS.textSecondary,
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
        backgroundColor: COLORS.equipmentPrimaryTint,
        borderColor: COLORS.equipmentPrimaryBorder,
    },
    pickerText: {
        flex: 1,
        fontSize: FONT_SIZES.xs + 1,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    pickerTextActive: {
        color: COLORS.equipmentPrimary,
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
        color: COLORS.equipmentPrimary,
    },
    addBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: COLORS.equipmentPrimary,
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.sm,
        borderRadius: RADIUS.pill,
    },
    addBtnText: {
        color: COLORS.textOnPrimary,
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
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
    emptyContainer: {
        flexGrow: 1,
        justifyContent: "center",
        padding: SPACING.lg,
    },
    emptyCard: {
        padding: SPACING.lg,
        alignItems: "center",
        gap: SPACING.sm,
    },
    emptyIconBox: {
        width: 56,
        height: 56,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.dangerTint,
        justifyContent: "center",
        alignItems: "center",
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
    modalBackdrop: {
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.45)",
        justifyContent: "flex-end",
    },
    modalSheet: {
        backgroundColor: COLORS.surface,
        borderTopLeftRadius: RADIUS.xl,
        borderTopRightRadius: RADIUS.xl,
        maxHeight: "70%",
        paddingTop: SPACING.sm,
        paddingBottom: SPACING.xl,
    },
    dragHandle: {
        width: 40,
        height: 4,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.border,
        alignSelf: "center",
        marginBottom: SPACING.sm,
    },
    modalHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: SPACING.md,
        paddingBottom: SPACING.sm,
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
        gap: SPACING.sm,
        paddingHorizontal: SPACING.md,
        paddingVertical: 14,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.surfaceMuted,
    },
    modalOptionSelected: {
        backgroundColor: COLORS.equipmentPrimaryTint,
    },
    radioOuter: {
        width: 20,
        height: 20,
        borderRadius: RADIUS.pill,
        borderWidth: 2,
        borderColor: COLORS.textMuted,
        alignItems: "center",
        justifyContent: "center",
    },
    radioOuterSelected: {
        borderColor: COLORS.equipmentPrimary,
    },
    radioInner: {
        width: 10,
        height: 10,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.equipmentPrimary,
    },
    modalOptionText: {
        fontSize: FONT_SIZES.md,
        fontWeight: "600",
        color: COLORS.textPrimary,
    },
    modalOptionTextSelected: {
        color: COLORS.equipmentPrimary,
        fontWeight: "800",
    },
});
