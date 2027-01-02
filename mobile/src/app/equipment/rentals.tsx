import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, ChevronDown, Plus, Search, SlidersHorizontal, Tag, Tractor, X } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { AppButton, AppCard, FadeInSlide, FarmYearSwitcher, ScreenWrapper, ViewingOldYearBanner, VoiceMicButton } from "@/components/ui";
import { COLORS, FONT_SIZES, PAYMENT_DIRECTION, PAYMENT_STATUS, PAYMENT_TARGET_TYPE, RADIUS, ROUTES, SPACING, TOUCH_TARGET } from "@/constants";
import { RentalCard } from "@/modules/equipment/RentalCard";
import { PaymentModal } from "@/modules/farming/PaymentModal";
import { equipmentRentalService, equipmentService } from "@/services";
import { useAppStore } from "@/store";
import type { IEquipmentRental } from "@/types";
import { formatRupees } from "@/utils";

const STATUS_FILTERS = ["ALL", PAYMENT_STATUS.UNPAID, PAYMENT_STATUS.PARTIAL, PAYMENT_STATUS.PAID] as const;

export default function EquipmentRentalsListScreen() {
    const { t } = useTranslation();
    const { equipmentId: initialEquipmentId } = useLocalSearchParams<{ equipmentId?: string }>();
    const activeFarmYear = useAppStore((state) => state.activeFarmYear);

    const [selectedEquipmentId, setSelectedEquipmentId] = useState<string>(initialEquipmentId || "");
    const [selectedStatus, setSelectedStatus] = useState<(typeof STATUS_FILTERS)[number]>("ALL");
    const [searchQuery, setSearchQuery] = useState("");
    const [equipmentModalOpen, setEquipmentModalOpen] = useState(false);
    const [statusModalOpen, setStatusModalOpen] = useState(false);
    const [selectedRentalForPay, setSelectedRentalForPay] = useState<IEquipmentRental | null>(null);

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
        data: rentals = [],
        isLoading,
        refetch,
        isRefetching,
    } = useQuery({
        queryKey: ["equipmentRentals", activeFarmYear?.id, selectedEquipmentId, selectedStatus],
        queryFn: () =>
            equipmentRentalService.getAll({
                ...(activeFarmYear?.id ? { farmYearId: activeFarmYear.id } : {}),
                ...(selectedEquipmentId ? { equipmentId: selectedEquipmentId } : {}),
                ...(selectedStatus !== "ALL" ? { paymentStatus: selectedStatus } : {}),
            }),
    });

    const equipmentNameById = useMemo(() => new Map(equipments.map((e) => [e.id, e.name])), [equipments]);

    const filteredRentals = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) {
            return rentals;
        }
        return rentals.filter(
            (r) =>
                r.workTitle.toLowerCase().includes(q) ||
                (r.partyContact?.name || "").toLowerCase().includes(q) ||
                (r.equipment?.name || "").toLowerCase().includes(q) ||
                (r.village || "").toLowerCase().includes(q),
        );
    }, [rentals, searchQuery]);

    const summary = useMemo(() => {
        return filteredRentals.reduce(
            (acc, r) => {
                acc.total += Number(r.totalAmount || 0);
                acc.received += Number(r.receivedAmount || 0);
                acc.pending += Number(r.pendingAmount || 0);
                return acc;
            },
            { total: 0, received: 0, pending: 0 },
        );
    }, [filteredRentals]);

    const selectedEquipmentLabel = selectedEquipmentId ? equipmentNameById.get(selectedEquipmentId) || t("equipment.allEquipments") : t("equipment.allEquipments");
    const selectedStatusLabel = selectedStatus === "ALL" ? `${t("equipment.statusLabel")}: ${t("common.all")}` : t(`expenses.statuses.${selectedStatus}`);
    const hasActiveFilters = Boolean(selectedEquipmentId) || selectedStatus !== "ALL" || searchQuery.trim().length > 0;

    const clearAllFilters = () => {
        setSelectedEquipmentId("");
        setSelectedStatus("ALL");
        setSearchQuery("");
    };

    const openCreateRental = () => {
        router.push(selectedEquipmentId ? { pathname: ROUTES.EQUIPMENT_RENTAL_FORM, params: { equipmentId: selectedEquipmentId } } : ROUTES.EQUIPMENT_RENTAL_FORM);
    };

    return (
        <ScreenWrapper padded={false}>
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
                    <ArrowLeft size={22} color={COLORS.textPrimary} />
                </Pressable>
                <View style={styles.titleWrap}>
                    <Text style={styles.headerTitle} numberOfLines={1}>
                        {t("equipment.rentalsTitle")}
                    </Text>
                </View>
                <FarmYearSwitcher />
            </View>

            <ViewingOldYearBanner />

            <View style={styles.summaryStrip}>
                <View style={styles.summaryCol}>
                    <Text style={styles.summaryLabel}>{t("equipment.totalBilledLabel")}</Text>
                    <Text style={styles.summaryValue} numberOfLines={1}>
                        {formatRupees(summary.total)}
                    </Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryCol}>
                    <Text style={styles.summaryLabel}>{t("equipment.receivedAmountLabel")}</Text>
                    <Text style={[styles.summaryValue, { color: COLORS.success }]} numberOfLines={1}>
                        {formatRupees(summary.received)}
                    </Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryCol}>
                    <Text style={styles.summaryLabel}>{t("equipment.pendingReceiveLabel")}</Text>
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
                    <Text style={styles.filterHintText}>{t("equipment.rentalsFilterHint")}</Text>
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

                    <Pressable onPress={() => setStatusModalOpen(true)} style={[styles.pickerTrigger, selectedStatus !== "ALL" && styles.pickerTriggerActive]}>
                        <Tag size={15} color={selectedStatus !== "ALL" ? COLORS.equipmentPrimary : COLORS.textSecondary} />
                        <Text style={[styles.pickerText, selectedStatus !== "ALL" && styles.pickerTextActive]} numberOfLines={1}>
                            {selectedStatusLabel}
                        </Text>
                        <ChevronDown size={16} color={selectedStatus !== "ALL" ? COLORS.equipmentPrimary : COLORS.textSecondary} />
                    </Pressable>
                </View>
            </View>

            <View style={styles.subHeaderRow}>
                <View style={styles.countGroup}>
                    <View style={styles.countPill}>
                        <Text style={styles.countLabel}>{t("equipment.tripsCountBadge", { count: filteredRentals.length })}</Text>
                    </View>
                    {hasActiveFilters ? (
                        <Pressable onPress={clearAllFilters} hitSlop={6}>
                            <Text style={styles.clearFiltersLink}>{t("actions.clear")}</Text>
                        </Pressable>
                    ) : null}
                </View>
                <Pressable onPress={openCreateRental} style={styles.addBtn} hitSlop={6}>
                    <Plus size={16} color={COLORS.textOnPrimary} />
                    <Text style={styles.addBtnText}>{t("equipment.addRental")}</Text>
                </Pressable>
            </View>

            {isLoading ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={COLORS.equipmentPrimary} />
                </View>
            ) : (
                <FlatList
                    data={filteredRentals}
                    keyExtractor={(item) => item.id}
                    contentContainerStyle={filteredRentals.length === 0 ? styles.emptyContainer : styles.listContent}
                    refreshing={isRefetching}
                    onRefresh={() => void refetch()}
                    showsVerticalScrollIndicator={false}
                    renderItem={({ item, index }) => (
                        <FadeInSlide delay={Math.min(index * 35, 180)} offsetY={8}>
                            <RentalCard
                                rental={item}
                                onPress={() => router.push({ pathname: ROUTES.EQUIPMENT_RENTAL_DETAIL, params: { id: item.id } })}
                                onReceivePress={Number(item.pendingAmount || 0) > 0 ? () => setSelectedRentalForPay(item) : undefined}
                            />
                        </FadeInSlide>
                    )}
                    ListEmptyComponent={
                        <AppCard style={styles.emptyCard}>
                            <View style={styles.emptyIconBox}>
                                <Tractor size={28} color={COLORS.equipmentPrimary} />
                            </View>
                            <Text style={styles.emptyTitle}>{t("equipment.rentalsEmptyTitle")}</Text>
                            <Text style={styles.emptySub}>{t("equipment.rentalsEmptySub")}</Text>
                            <AppButton title={`+ ${t("equipment.addRental")}`} onPress={openCreateRental} primaryColor={COLORS.equipmentPrimary} />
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

            <Modal visible={statusModalOpen} transparent animationType="slide" onRequestClose={() => setStatusModalOpen(false)}>
                <View style={styles.modalBackdrop}>
                    <Pressable style={StyleSheet.absoluteFill} onPress={() => setStatusModalOpen(false)} />
                    <View style={styles.modalSheet}>
                        <View style={styles.dragHandle} />
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>{t("equipment.statusLabel")}</Text>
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
                                        <Text style={[styles.modalOptionText, isSelected && styles.modalOptionTextSelected]}>{item === "ALL" ? t("common.all") : t(`expenses.statuses.${item}`)}</Text>
                                    </Pressable>
                                );
                            }}
                        />
                    </View>
                </View>
            </Modal>

            <Modal visible={statusModalOpen} transparent animationType="slide" onRequestClose={() => setStatusModalOpen(false)}>
                <View style={styles.modalBackdrop}>
                    <Pressable style={StyleSheet.absoluteFill} onPress={() => setStatusModalOpen(false)} />
                    <View style={styles.modalSheet}>
                        <View style={styles.dragHandle} />
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>{t("equipment.statusLabel")}</Text>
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
                                        <Text style={[styles.modalOptionText, isSelected && styles.modalOptionTextSelected]}>{item === "ALL" ? t("common.all") : t(`expenses.statuses.${item}`)}</Text>
                                    </Pressable>
                                );
                            }}
                        />
                    </View>
                </View>
            </Modal>

            {selectedRentalForPay ? (
                <PaymentModal
                    visible={Boolean(selectedRentalForPay)}
                    onClose={() => setSelectedRentalForPay(null)}
                    targetType={PAYMENT_TARGET_TYPE.EQUIPMENT_RENTAL}
                    targetId={selectedRentalForPay.id}
                    title={selectedRentalForPay.partyContact?.name || selectedRentalForPay.workTitle}
                    maxAmount={Number(selectedRentalForPay.pendingAmount || 0)}
                    farmYearId={activeFarmYear?.id}
                    direction={PAYMENT_DIRECTION.IN}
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
        backgroundColor: COLORS.equipmentPrimaryTint,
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
