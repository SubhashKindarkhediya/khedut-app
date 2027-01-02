import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowDownLeft, ArrowLeft, ArrowUpRight, CheckCircle2, ChevronDown, ChevronRight, LandPlot, Phone, Search, UserCheck, Wallet, X } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, Keyboard, Linking, Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppButton, AppCard, FadeInSlide, FarmYearSwitcher, ScreenWrapper, ViewingOldYearBanner, VoiceMicButton } from "@/components/ui";
import { COLORS, EXPENSE_REF_TYPE, FONT_SIZES, PAYMENT_DIRECTION, PAYMENT_TARGET_TYPE, RADIUS, ROUTES, SPACING, TOUCH_TARGET } from "@/constants";
import { PaymentModal } from "@/modules/farming/PaymentModal";
import { farmService, reportService } from "@/services";
import { useAppStore } from "@/store";
import type { IPendingPartyGroup, IPendingPayItem, IPendingReceiveItem } from "@/types";
import { extractApiErrorMessage, formatDisplayDate, formatRupees, getOpenFarmsForYear } from "@/utils";

type TDuesTab = "RECEIVE" | "PAY";

interface IActivePaymentState {
    targetType: PAYMENT_TARGET_TYPE;
    direction: PAYMENT_DIRECTION;
    targetId: string;
    title: string;
    maxAmount: number;
    farmYearId: string;
    farmId?: string | null;
}

export default function PendingDuesScreen() {
    const { t } = useTranslation();
    const insets = useSafeAreaInsets();
    const activeFarmYear = useAppStore((state) => state.activeFarmYear);
    const { defaultFarmId, defaultTab } = useLocalSearchParams<{ defaultFarmId?: string; defaultTab?: TDuesTab }>();

    const [activeTab, setActiveTab] = useState<TDuesTab>(defaultTab === "PAY" ? "PAY" : "RECEIVE");
    const [selectedFarmId, setSelectedFarmId] = useState<string>(defaultFarmId || "ALL");
    const [searchText, setSearchText] = useState("");
    const [farmModalOpen, setFarmModalOpen] = useState(false);
    const [activePayment, setActivePayment] = useState<IActivePaymentState | null>(null);
    const didAutoSelectTabRef = useRef(Boolean(defaultTab));

    const { data: farms = [] } = useQuery({
        queryKey: ["farms"],
        queryFn: () => farmService.getAll(),
    });

    const {
        data: dues,
        isLoading,
        isError,
        error,
        refetch,
        isRefetching,
    } = useQuery({
        queryKey: ["pendingDues", activeFarmYear?.id, selectedFarmId],
        queryFn: () =>
            reportService.getPendingDues({
                farmYearId: activeFarmYear?.id,
                ...(selectedFarmId !== "ALL" ? { farmId: selectedFarmId } : {}),
            }),
        enabled: Boolean(activeFarmYear?.id),
    });

    useEffect(() => {
        if (!didAutoSelectTabRef.current && dues) {
            didAutoSelectTabRef.current = true;
            if (dues.toReceive.length === 0 && dues.toPay.length > 0) {
                setActiveTab("PAY");
            }
        }
    }, [dues]);

    const openFarms = useMemo(() => getOpenFarmsForYear(farms, activeFarmYear?.id), [farms, activeFarmYear?.id]);
    const farmNameById = useMemo(() => new Map(farms.map((f) => [f.id, f.name])), [farms]);
    const selectedFarmLabel = selectedFarmId === "ALL" ? t("khetiHub.allFarms") : farmNameById.get(selectedFarmId) || t("khetiHub.allFarms");

    const filteredReceiveGroups = useMemo(() => {
        const list = dues?.toReceive || [];
        const q = searchText.trim().toLowerCase();
        if (!q) {
            return list;
        }
        return list
            .map((group) => {
                const partyMatch = group.contactName.toLowerCase().includes(q) || (group.phone || "").includes(q);
                if (partyMatch) {
                    return group;
                }
                const matchedItems = group.items.filter((item) => item.title.toLowerCase().includes(q));
                if (matchedItems.length === 0) {
                    return null;
                }
                const totalPending = matchedItems.reduce((sum, item) => sum + Number(item.pendingAmount || 0), 0);
                return { ...group, items: matchedItems, totalPending };
            })
            .filter((g): g is IPendingPartyGroup<IPendingReceiveItem> => Boolean(g));
    }, [dues?.toReceive, searchText]);

    const filteredPayGroups = useMemo(() => {
        const list = dues?.toPay || [];
        const q = searchText.trim().toLowerCase();
        if (!q) {
            return list;
        }
        return list
            .map((group) => {
                const partyMatch = group.contactName.toLowerCase().includes(q) || (group.phone || "").includes(q);
                if (partyMatch) {
                    return group;
                }
                const matchedItems = group.items.filter((item) => item.itemName.toLowerCase().includes(q));
                if (matchedItems.length === 0) {
                    return null;
                }
                const totalPending = matchedItems.reduce((sum, item) => sum + Number(item.pendingAmount || 0), 0);
                return { ...group, items: matchedItems, totalPending };
            })
            .filter((g): g is IPendingPartyGroup<IPendingPayItem> => Boolean(g));
    }, [dues?.toPay, searchText]);

    const totals = dues?.totals ?? { totalToPay: 0, totalToReceive: 0, netPendingBalance: 0 };
    const isNetPositive = totals.netPendingBalance >= 0;
    const hasActiveFilters = selectedFarmId !== "ALL" || searchText.trim().length > 0;

    const clearAllFilters = () => {
        setSelectedFarmId("ALL");
        setSearchText("");
    };

    const handleCallPhone = (phone: string) => {
        void Linking.openURL(`tel:${phone}`);
    };

    const openPayDetail = (item: IPendingPayItem) => {
        if (item.refType === EXPENSE_REF_TYPE.LABOUR && item.refId) {
            router.push({ pathname: ROUTES.FARMING_LABOUR_DETAIL, params: { id: item.refId } });
            return;
        }
        router.push({ pathname: ROUTES.FARMING_EXPENSE_DETAIL, params: { id: item.id } });
    };

    const openReceiveDetail = (item: IPendingReceiveItem) => {
        router.push({ pathname: ROUTES.FARMING_INCOME_DETAIL, params: { id: item.id } });
    };

    const renderGroupCard = (group: IPendingPartyGroup<IPendingReceiveItem | IPendingPayItem>, mode: TDuesTab) => {
        const isReceive = mode === "RECEIVE";
        const displayName = group.contactId ? group.contactName : t("pendingDues.unassignedParty");

        return (
            <View style={styles.partyCard}>
                <View style={styles.partyHeader}>
                    <View style={[styles.partyAvatar, { backgroundColor: isReceive ? COLORS.successTint : COLORS.dangerTint }]}>
                        <UserCheck size={18} color={isReceive ? COLORS.success : COLORS.danger} />
                    </View>
                    <View style={styles.partyTitleCol}>
                        <Text style={styles.partyName} numberOfLines={1}>
                            {displayName}
                        </Text>
                        <View style={styles.partyMetaRow}>
                            {group.contactType ? <Text style={styles.partyBadge}>{t(`contacts.types.${group.contactType}`)}</Text> : null}
                            <Text style={styles.partyCount}>{t("pendingDues.itemsCount", { count: group.items.length })}</Text>
                        </View>
                    </View>

                    {group.phone ? (
                        <Pressable onPress={() => handleCallPhone(group.phone as string)} style={styles.callBtn} hitSlop={6}>
                            <Phone size={15} color={COLORS.primary} />
                        </Pressable>
                    ) : null}

                    <View style={styles.partyTotalCol}>
                        <Text style={[styles.partyTotalAmount, { color: isReceive ? COLORS.success : COLORS.danger }]}>{formatRupees(group.totalPending)}</Text>
                    </View>
                </View>

                <View style={styles.itemsList}>
                    {group.items.map((rawItem, idx) => {
                        const isLast = idx === group.items.length - 1;
                        if (isReceive) {
                            const item = rawItem as IPendingReceiveItem;
                            return (
                                <Pressable key={item.id} onPress={() => openReceiveDetail(item)} style={[styles.billRow, !isLast && styles.billRowBorder]}>
                                    <View style={styles.billInfoCol}>
                                        <Text style={styles.billTitle} numberOfLines={1}>
                                            {item.title}
                                        </Text>
                                        <Text style={styles.billMeta} numberOfLines={1}>
                                            {formatDisplayDate(item.date)} • {t(`incomes.categories.${item.category}`)} • {t("pendingDues.totalBillLabel", { amount: formatRupees(item.totalAmount) })}
                                        </Text>
                                        <Text style={[styles.billPending, { color: COLORS.warning }]}>
                                            {t("incomes.pendingLabel")}: {formatRupees(item.pendingAmount)}
                                        </Text>
                                    </View>

                                    <Pressable
                                        onPress={(e) => {
                                            e.stopPropagation();
                                            setActivePayment({
                                                targetType: PAYMENT_TARGET_TYPE.INCOME,
                                                direction: PAYMENT_DIRECTION.IN,
                                                targetId: item.id,
                                                title: item.title,
                                                maxAmount: Number(item.pendingAmount || 0),
                                                farmYearId: item.farmYearId,
                                                farmId: item.farmId,
                                            });
                                        }}
                                        style={[styles.quickPayBtn, styles.quickReceiveBtn]}
                                        hitSlop={6}
                                    >
                                        <Wallet size={13} color={COLORS.success} />
                                        <Text style={[styles.quickPayText, { color: COLORS.success }]}>{t("incomes.receiveNowBtn")}</Text>
                                    </Pressable>
                                    <ChevronRight size={16} color={COLORS.textMuted} />
                                </Pressable>
                            );
                        }

                        const item = rawItem as IPendingPayItem;
                        return (
                            <Pressable key={item.id} onPress={() => openPayDetail(item)} style={[styles.billRow, !isLast && styles.billRowBorder]}>
                                <View style={styles.billInfoCol}>
                                    <View style={styles.billTitleRow}>
                                        <Text style={styles.billTitle} numberOfLines={1}>
                                            {item.itemName}
                                        </Text>
                                        {item.refType === EXPENSE_REF_TYPE.LABOUR ? <Text style={styles.refTag}>{t("expenses.systemBadgeLabour")}</Text> : null}
                                        {item.refType === EXPENSE_REF_TYPE.LEASE ? <Text style={styles.refTag}>{t("expenses.systemBadgeLease")}</Text> : null}
                                    </View>
                                    <Text style={styles.billMeta} numberOfLines={1}>
                                        {formatDisplayDate(item.date)} • {t(`expenses.categories.${item.category}`)} • {t("pendingDues.totalBillLabel", { amount: formatRupees(item.totalAmount) })}
                                    </Text>
                                    <Text style={[styles.billPending, { color: COLORS.danger }]}>
                                        {t("expenses.pendingLabel")}: {formatRupees(item.pendingAmount)}
                                    </Text>
                                </View>

                                <Pressable
                                    onPress={(e) => {
                                        e.stopPropagation();
                                        setActivePayment({
                                            targetType: PAYMENT_TARGET_TYPE.EXPENSE,
                                            direction: PAYMENT_DIRECTION.OUT,
                                            targetId: item.id,
                                            title: item.itemName,
                                            maxAmount: Number(item.pendingAmount || 0),
                                            farmYearId: item.farmYearId,
                                            farmId: item.farmId,
                                        });
                                    }}
                                    style={styles.quickPayBtn}
                                    hitSlop={6}
                                >
                                    <Wallet size={13} color={COLORS.primary} />
                                    <Text style={styles.quickPayText}>{t("expenses.payNowBtn")}</Text>
                                </Pressable>
                                <ChevronRight size={16} color={COLORS.textMuted} />
                            </Pressable>
                        );
                    })}
                </View>
            </View>
        );
    };

    const currentGroups = activeTab === "RECEIVE" ? filteredReceiveGroups : filteredPayGroups;

    return (
        <ScreenWrapper padded={false}>
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
                    <ArrowLeft size={22} color={COLORS.textPrimary} />
                </Pressable>
                <View style={styles.titleWrap}>
                    <Text style={styles.title} numberOfLines={1}>
                        {t("pendingDues.title")}
                    </Text>
                </View>
                <FarmYearSwitcher />
            </View>

            <View style={styles.bannerWrap}>
                <ViewingOldYearBanner />
            </View>

            {/* Summary Strip */}
            <View style={styles.summaryStrip}>
                <View style={styles.summaryCol}>
                    <Text style={styles.summaryLabel}>{t("pendingDues.toReceiveLabel")}</Text>
                    <Text style={[styles.summaryValue, { color: COLORS.success }]} numberOfLines={1}>
                        {formatRupees(totals.totalToReceive)}
                    </Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryCol}>
                    <Text style={styles.summaryLabel}>{t("pendingDues.toPayLabel")}</Text>
                    <Text style={[styles.summaryValue, { color: COLORS.danger }]} numberOfLines={1}>
                        {formatRupees(totals.totalToPay)}
                    </Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryCol}>
                    <Text style={styles.summaryLabel}>{t("pendingDues.netPendingLabel")}</Text>
                    <Text style={[styles.summaryValue, { color: isNetPositive ? COLORS.success : COLORS.danger }]} numberOfLines={1}>
                        {formatRupees(Math.abs(totals.netPendingBalance))}
                    </Text>
                </View>
            </View>

            {/* Filters: Search + Farm Picker + Segmented Tabs */}
            <View style={styles.filtersContainer}>
                <View style={styles.searchFarmRow}>
                    <View style={styles.searchBar}>
                        <Search size={16} color={COLORS.textMuted} />
                        <TextInput
                            style={styles.searchInput}
                            value={searchText}
                            onChangeText={setSearchText}
                            placeholder={t("pendingDues.searchPlaceholder")}
                            placeholderTextColor={COLORS.textMuted}
                        />
                        {searchText ? (
                            <Pressable onPress={() => setSearchText("")} hitSlop={8}>
                                <X size={15} color={COLORS.textMuted} />
                            </Pressable>
                        ) : null}
                        <VoiceMicButton value={searchText} onChangeText={setSearchText} />
                    </View>

                    <Pressable
                        onPress={() => {
                            Keyboard.dismiss();
                            setFarmModalOpen(true);
                        }}
                        style={[styles.farmTrigger, selectedFarmId !== "ALL" && styles.farmTriggerActive]}
                    >
                        <LandPlot size={14} color={selectedFarmId !== "ALL" ? COLORS.primary : COLORS.textSecondary} />
                        <Text style={[styles.farmTriggerText, selectedFarmId !== "ALL" && styles.farmTriggerTextActive]} numberOfLines={1}>
                            {selectedFarmLabel}
                        </Text>
                        <ChevronDown size={15} color={selectedFarmId !== "ALL" ? COLORS.primary : COLORS.textSecondary} />
                    </Pressable>
                </View>

                <View style={styles.segmentedTrack}>
                    <Pressable onPress={() => setActiveTab("RECEIVE")} style={[styles.segmentTab, activeTab === "RECEIVE" && styles.segmentTabActive]}>
                        <ArrowDownLeft size={14} color={activeTab === "RECEIVE" ? COLORS.success : COLORS.textSecondary} />
                        <Text style={[styles.segmentText, activeTab === "RECEIVE" && { color: COLORS.success, fontWeight: "800" }]} numberOfLines={1}>
                            {t("pendingDues.tabReceive", { count: filteredReceiveGroups.length })}
                        </Text>
                    </Pressable>

                    <Pressable onPress={() => setActiveTab("PAY")} style={[styles.segmentTab, activeTab === "PAY" && styles.segmentTabActive]}>
                        <ArrowUpRight size={14} color={activeTab === "PAY" ? COLORS.danger : COLORS.textSecondary} />
                        <Text style={[styles.segmentText, activeTab === "PAY" && { color: COLORS.danger, fontWeight: "800" }]} numberOfLines={1}>
                            {t("pendingDues.tabPay", { count: filteredPayGroups.length })}
                        </Text>
                    </Pressable>
                </View>

                {hasActiveFilters ? (
                    <View style={styles.activeFilterStrip}>
                        <Pressable onPress={clearAllFilters} style={styles.clearFilterPill} hitSlop={6}>
                            <X size={12} color={COLORS.primary} />
                            <Text style={styles.clearFilterText}>{t("actions.clear")}</Text>
                        </Pressable>
                    </View>
                ) : null}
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
                    data={currentGroups as Array<IPendingPartyGroup<IPendingReceiveItem | IPendingPayItem>>}
                    keyExtractor={(item, idx) => item.contactId || `unassigned-${idx}`}
                    contentContainerStyle={[styles.listContent, { paddingBottom: Math.max(insets.bottom, SPACING.xxl) }]}
                    keyboardShouldPersistTaps="handled"
                    onRefresh={() => {
                        void refetch();
                    }}
                    refreshing={isRefetching}
                    renderItem={({ item, index }) => (
                        <FadeInSlide delay={Math.min(index * 40, 200)} offsetY={10}>
                            {renderGroupCard(item, activeTab)}
                        </FadeInSlide>
                    )}
                    ListEmptyComponent={
                        <AppCard style={styles.emptyCard}>
                            <View style={[styles.emptyIcon, { backgroundColor: activeTab === "RECEIVE" ? COLORS.successTint : COLORS.primaryTint }]}>
                                <CheckCircle2 size={30} color={COLORS.success} />
                            </View>
                            <Text style={styles.emptyTitle}>{activeTab === "RECEIVE" ? t("pendingDues.emptyReceiveTitle") : t("pendingDues.emptyPayTitle")}</Text>
                            <Text style={styles.emptySubtitle}>{activeTab === "RECEIVE" ? t("pendingDues.emptyReceiveSubtitle") : t("pendingDues.emptyPaySubtitle")}</Text>
                            {hasActiveFilters ? <AppButton title={t("actions.clear")} variant="outline" onPress={clearAllFilters} style={styles.emptyBtn} /> : null}
                        </AppCard>
                    }
                />
            )}

            <Modal visible={farmModalOpen} transparent animationType="slide" onRequestClose={() => setFarmModalOpen(false)}>
                <View style={styles.modalBackdrop}>
                    <Pressable style={StyleSheet.absoluteFill} onPress={() => setFarmModalOpen(false)} />
                    <View style={[styles.modalSheet, { paddingBottom: Math.max(insets.bottom, SPACING.lg) }]}>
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

            {activePayment ? (
                <PaymentModal
                    visible={Boolean(activePayment)}
                    onClose={() => setActivePayment(null)}
                    targetType={activePayment.targetType}
                    direction={activePayment.direction}
                    targetId={activePayment.targetId}
                    title={activePayment.title}
                    maxAmount={activePayment.maxAmount}
                    farmYearId={activePayment.farmYearId}
                    farmId={activePayment.farmId}
                    onSuccess={() => void refetch()}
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
    bannerWrap: {
        paddingHorizontal: SPACING.md,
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
        marginBottom: SPACING.xs + 2,
    },
    searchFarmRow: {
        flexDirection: "row",
        gap: SPACING.xs + 2,
    },
    searchBar: {
        flex: 1.35,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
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
    farmTrigger: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.md,
        borderWidth: 1,
        borderColor: COLORS.border,
        paddingHorizontal: SPACING.sm + 2,
        height: 40,
    },
    farmTriggerActive: {
        backgroundColor: COLORS.primaryTint,
        borderColor: COLORS.primary,
    },
    farmTriggerText: {
        flex: 1,
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    farmTriggerTextActive: {
        color: COLORS.primary,
    },
    segmentedTrack: {
        flexDirection: "row",
        backgroundColor: COLORS.surfaceMuted,
        borderRadius: RADIUS.md,
        padding: 3,
    },
    segmentTab: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 5,
        paddingVertical: 6.5,
        borderRadius: RADIUS.sm,
    },
    activeFilterStrip: {
        flexDirection: "row",
        justifyContent: "flex-end",
    },
    clearFilterPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
        backgroundColor: COLORS.primaryTint,
        paddingHorizontal: SPACING.sm,
        paddingVertical: 3.5,
        borderRadius: RADIUS.pill,
    },
    clearFilterText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.primary,
    },
    segmentTabActive: {
        backgroundColor: COLORS.surface,
        shadowColor: "#1F2937",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.08,
        shadowRadius: 2,
        elevation: 2,
    },
    segmentText: {
        fontSize: FONT_SIZES.xs + 1,
        fontWeight: "600",
        color: COLORS.textSecondary,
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
    partyCard: {
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.md + 2,
        borderWidth: 1,
        borderColor: COLORS.border,
        marginBottom: SPACING.sm + 2,
        overflow: "hidden",
    },
    partyHeader: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
        paddingHorizontal: SPACING.md - 2,
        paddingVertical: SPACING.sm + 2,
        backgroundColor: COLORS.background,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.surfaceMuted,
    },
    partyAvatar: {
        width: 34,
        height: 34,
        borderRadius: RADIUS.sm + 2,
        alignItems: "center",
        justifyContent: "center",
    },
    partyTitleCol: {
        flex: 1,
    },
    partyName: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    partyMetaRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        marginTop: 2,
    },
    partyBadge: {
        fontSize: 10,
        fontWeight: "800",
        color: COLORS.primary,
        backgroundColor: COLORS.primaryTint,
        paddingHorizontal: 7,
        paddingVertical: 1,
        borderRadius: RADIUS.pill,
    },
    partyCount: {
        fontSize: 11,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    callBtn: {
        width: 34,
        height: 34,
        borderRadius: 17,
        backgroundColor: COLORS.primaryTint,
        alignItems: "center",
        justifyContent: "center",
    },
    partyTotalCol: {
        alignItems: "flex-end",
    },
    partyTotalAmount: {
        fontSize: FONT_SIZES.md,
        fontWeight: "900",
    },
    itemsList: {
        paddingHorizontal: SPACING.md,
    },
    billRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
        paddingVertical: SPACING.sm + 2,
    },
    billRowBorder: {
        borderBottomWidth: 1,
        borderBottomColor: COLORS.surfaceMuted,
    },
    billInfoCol: {
        flex: 1,
    },
    billTitleRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    billTitle: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "800",
        color: COLORS.textPrimary,
        flexShrink: 1,
    },
    refTag: {
        fontSize: 10,
        fontWeight: "800",
        color: COLORS.infoBlue,
        backgroundColor: COLORS.infoBlueTint,
        paddingHorizontal: 6,
        paddingVertical: 1,
        borderRadius: RADIUS.pill,
    },
    billMeta: {
        fontSize: 11,
        fontWeight: "600",
        color: COLORS.textSecondary,
        marginTop: 2,
    },
    billPending: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "800",
        marginTop: 2,
    },
    quickPayBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: COLORS.primaryTint,
        borderWidth: 1,
        borderColor: COLORS.primary,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: RADIUS.pill,
    },
    quickReceiveBtn: {
        backgroundColor: COLORS.successTint,
        borderColor: COLORS.success,
    },
    quickPayText: {
        fontSize: 11,
        fontWeight: "800",
        color: COLORS.primary,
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
