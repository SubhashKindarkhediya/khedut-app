import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import type { TFunction } from "i18next";
import { ArrowLeft, Calendar, ChevronRight, MapPin, Phone, Plus, Share2, Tractor, Users, Wallet } from "lucide-react-native";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, Linking, Pressable, Share, StyleSheet, Text, View } from "react-native";
import { AppCard, FadeInSlide, FarmYearSwitcher, ScalePressable, ScreenWrapper, ViewingOldYearBanner } from "@/components/ui";
import { COLORS, FONT_SIZES, PAYMENT_DIRECTION, PAYMENT_STATUS, PAYMENT_TARGET_TYPE, RADIUS, RENTAL_BILLING_UNIT, ROUTES, SPACING, TOUCH_TARGET } from "@/constants";
import { PaymentModal } from "@/modules/farming/PaymentModal";
import { equipmentReportService } from "@/services";
import { useAppStore } from "@/store";
import type { IEquipmentPartyLedgerItem } from "@/types";
import { formatDisplayDate, formatRupees } from "@/utils";

type TRentalStatusFilter = "ALL" | "PENDING" | "PAID";

const STATUS_BADGE: Record<PAYMENT_STATUS, { bg: string; text: string }> = {
    [PAYMENT_STATUS.PAID]: { bg: COLORS.successTint, text: COLORS.success },
    [PAYMENT_STATUS.PARTIAL]: { bg: COLORS.warningTint, text: COLORS.warning },
    [PAYMENT_STATUS.UNPAID]: { bg: COLORS.dangerTint, text: COLORS.danger },
};

const formatBillingMeta = (t: TFunction, item: IEquipmentPartyLedgerItem): string => {
    let unitPart = t(`equipment.billingUnits.${item.billingUnit}`);
    if (item.billingUnit === RENTAL_BILLING_UNIT.HOUR && item.durationMinutes && item.durationMinutes > 0) {
        const hrs = Math.floor(item.durationMinutes / 60);
        const mins = item.durationMinutes % 60;
        if (hrs > 0 && mins > 0) {
            unitPart = `${hrs} ${t("equipment.hoursLabel")} ${mins} ${t("equipment.minutesLabel")}`;
        } else if (hrs > 0) {
            unitPart = `${hrs} ${t("equipment.billingUnits.HOUR")}`;
        } else {
            unitPart = `${mins} ${t("equipment.minutesLabel")}`;
        }
    } else if (item.qty !== null && item.qty !== undefined) {
        unitPart = `${Number(item.qty)} ${t(`equipment.billingUnits.${item.billingUnit}`)}`;
    }
    if (item.rate !== null && item.rate !== undefined && item.rate > 0 && item.billingUnit !== RENTAL_BILLING_UNIT.FIXED) {
        return `${unitPart} × ${formatRupees(item.rate)}`;
    }
    return unitPart;
};

export default function EquipmentPartyDetailScreen() {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const { partyId, partyName: paramPartyName, initialFilter } = useLocalSearchParams<{ partyId: string; partyName?: string; initialFilter?: string }>();
    const activeFarmYear = useAppStore((state) => state.activeFarmYear);

    const [filter, setFilter] = useState<TRentalStatusFilter>(initialFilter === "PENDING" ? "PENDING" : "ALL");
    const [selectedBillForPay, setSelectedBillForPay] = useState<IEquipmentPartyLedgerItem | null>(null);

    const {
        data: report,
        isLoading,
        refetch,
        isRefetching,
    } = useQuery({
        queryKey: ["equipmentReport", "partyLedger", activeFarmYear?.id, partyId],
        queryFn: () =>
            equipmentReportService.getPartyLedger({
                ...(activeFarmYear?.id ? { farmYearId: activeFarmYear.id } : {}),
                partyContactId: partyId,
            }),
        enabled: Boolean(partyId),
    });

    const party = report?.parties?.[0];
    const displayName = party?.contactName || paramPartyName || t("equipment.partyDetailTitle");
    const allItems = party?.items || [];

    const pendingItemsCount = useMemo(() => allItems.filter((x) => x.pendingAmount > 0).length, [allItems]);
    const paidItemsCount = useMemo(() => allItems.filter((x) => x.pendingAmount <= 0).length, [allItems]);

    const filteredItems = useMemo(() => {
        if (filter === "PENDING") {
            return allItems.filter((x) => x.pendingAmount > 0);
        }
        if (filter === "PAID") {
            return allItems.filter((x) => x.pendingAmount <= 0);
        }
        return allItems;
    }, [allItems, filter]);

    const handleShareReminder = async () => {
        if (!party) {
            return;
        }
        const message = t("equipment.partyShareMessage", {
            name: party.contactName,
            count: party.rentalsCount,
            total: formatRupees(party.totalBilled),
            received: formatRupees(party.totalReceived),
            pending: formatRupees(party.totalPending),
        });
        await Share.share({ message }).catch(() => undefined);
    };

    const handlePaymentSuccess = async () => {
        await Promise.all([queryClient.invalidateQueries({ queryKey: ["equipmentReport"] }), queryClient.invalidateQueries({ queryKey: ["equipmentRentals"] })]);
        void refetch();
    };

    return (
        <ScreenWrapper padded={false}>
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
                    <ArrowLeft size={22} color={COLORS.textPrimary} />
                </Pressable>
                <View style={styles.titleWrap}>
                    <Text style={styles.headerTitle} numberOfLines={1}>
                        {displayName}
                    </Text>
                    {party?.village || party?.phone ? (
                        <View style={styles.headerSubRow}>
                            {party.village ? (
                                <View style={styles.headerMetaChip}>
                                    <MapPin size={11} color={COLORS.textSecondary} />
                                    <Text style={styles.headerSubText} numberOfLines={1}>
                                        {party.village}
                                    </Text>
                                </View>
                            ) : null}
                            {party.phone ? (
                                <View style={styles.headerMetaChip}>
                                    <Phone size={11} color={COLORS.textSecondary} />
                                    <Text style={styles.headerSubText}>{party.phone}</Text>
                                </View>
                            ) : null}
                        </View>
                    ) : (
                        <Text style={styles.headerSubText}>{t("equipment.partyDetailTitle")}</Text>
                    )}
                </View>
                <FarmYearSwitcher />
            </View>

            <ViewingOldYearBanner />

            <View style={styles.summaryStrip}>
                <View style={styles.summaryCol}>
                    <Text style={styles.summaryLabel}>{t("equipment.totalBilledLabel")}</Text>
                    <Text style={styles.summaryValue} numberOfLines={1}>
                        {formatRupees(party?.totalBilled ?? 0)}
                    </Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryCol}>
                    <Text style={styles.summaryLabel}>{t("equipment.totalReceivedLabel")}</Text>
                    <Text style={[styles.summaryValue, { color: COLORS.success }]} numberOfLines={1}>
                        {formatRupees(party?.totalReceived ?? 0)}
                    </Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryCol}>
                    <Text style={styles.summaryLabel}>{t("equipment.pendingReceiveLabel")}</Text>
                    <Text style={[styles.summaryValue, { color: party && party.totalPending > 0 ? COLORS.warning : COLORS.textSecondary }]} numberOfLines={1}>
                        {formatRupees(party?.totalPending ?? 0)}
                    </Text>
                </View>
            </View>

            <View style={styles.filtersContainer}>
                {party ? (
                    <View style={styles.contactActionsRow}>
                        {party.phone ? (
                            <Pressable onPress={() => void Linking.openURL(`tel:${party.phone}`)} style={styles.contactActionBtn}>
                                <Phone size={14} color={COLORS.slateTagText} />
                                <Text style={styles.contactActionBtnText}>{t("equipment.callCustomerBtn")}</Text>
                            </Pressable>
                        ) : null}
                        <Pressable onPress={() => void handleShareReminder()} style={styles.shareActionBtn}>
                            <Share2 size={14} color={COLORS.success} />
                            <Text style={styles.shareActionBtnText}>{t("equipment.shareReminderBtn")}</Text>
                        </Pressable>
                    </View>
                ) : null}

                {allItems.length > 0 ? (
                    <View style={styles.statusSegmentedTrack}>
                        <Pressable onPress={() => setFilter("ALL")} style={[styles.statusTab, filter === "ALL" && styles.statusTabActive]}>
                            <Text style={[styles.statusTabText, filter === "ALL" && styles.statusTabTextActive]} numberOfLines={1}>
                                {t("equipment.partyFilterAll", { count: allItems.length })}
                            </Text>
                        </Pressable>
                        <Pressable onPress={() => setFilter("PENDING")} style={[styles.statusTab, filter === "PENDING" && styles.statusTabActive]}>
                            <Text style={[styles.statusTabText, filter === "PENDING" && styles.statusTabTextActive]} numberOfLines={1}>
                                {t("equipment.partyFilterPending", { count: pendingItemsCount })}
                            </Text>
                        </Pressable>
                        <Pressable onPress={() => setFilter("PAID")} style={[styles.statusTab, filter === "PAID" && styles.statusTabActive]}>
                            <Text style={[styles.statusTabText, filter === "PAID" && styles.statusTabTextActive]} numberOfLines={1}>
                                {t("equipment.partyFilterPaid", { count: paidItemsCount })}
                            </Text>
                        </Pressable>
                    </View>
                ) : null}
            </View>

            <View style={styles.subHeaderRow}>
                <View style={styles.countPill}>
                    <Text style={styles.countLabel}>{t("equipment.tripsCountBadge", { count: filteredItems.length })}</Text>
                </View>
                <Pressable onPress={() => router.push({ pathname: ROUTES.EQUIPMENT_RENTAL_FORM, params: { partyContactId: partyId } })} style={styles.addBtn} hitSlop={6}>
                    <Plus size={16} color={COLORS.textOnPrimary} />
                    <Text style={styles.addBtnText}>{t("equipment.addRental")}</Text>
                </Pressable>
            </View>

            {isLoading && !party ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={COLORS.equipmentPrimary} />
                </View>
            ) : (
                <FlatList
                    data={filteredItems}
                    keyExtractor={(item) => item.id}
                    contentContainerStyle={filteredItems.length === 0 ? styles.emptyContainer : styles.listContent}
                    refreshing={isRefetching}
                    onRefresh={() => void refetch()}
                    showsVerticalScrollIndicator={false}
                    renderItem={({ item, index }) => {
                        const badge = STATUS_BADGE[item.paymentStatus] || STATUS_BADGE[PAYMENT_STATUS.UNPAID];
                        return (
                            <FadeInSlide delay={Math.min(index * 35, 180)} offsetY={8}>
                                <ScalePressable onPress={() => router.push({ pathname: ROUTES.EQUIPMENT_RENTAL_DETAIL, params: { id: item.id } })} activeScale={0.985} contentStyle={styles.rentalCard}>
                                    <View style={styles.rentalTopRow}>
                                        <View style={styles.rentalTitleCol}>
                                            <Text style={styles.rentalTitle} numberOfLines={1}>
                                                {item.workTitle}
                                            </Text>
                                            <View style={styles.rentalMetaRow}>
                                                <View style={styles.dateChip}>
                                                    <Calendar size={11} color={COLORS.textMuted} />
                                                    <Text style={styles.dateText}>{formatDisplayDate(item.rentalDate)}</Text>
                                                </View>
                                                {item.equipmentName ? (
                                                    <View style={styles.equipTag}>
                                                        <Tractor size={11} color={COLORS.slateTagText} />
                                                        <Text style={styles.equipTagText} numberOfLines={1}>
                                                            {item.equipmentName}
                                                        </Text>
                                                    </View>
                                                ) : null}
                                                <Text style={styles.unitMetaText}>{formatBillingMeta(t, item)}</Text>
                                            </View>
                                        </View>

                                        <View style={styles.rentalAmountCol}>
                                            <View style={styles.amountArrowRow}>
                                                <Text style={styles.rentalTotal}>{formatRupees(item.totalAmount)}</Text>
                                                <ChevronRight size={15} color={COLORS.textMuted} />
                                            </View>
                                            <View style={[styles.statusPill, { backgroundColor: badge.bg }]}>
                                                <Text style={[styles.statusText, { color: badge.text }]}>{t(`expenses.statuses.${item.paymentStatus}`)}</Text>
                                            </View>
                                        </View>
                                    </View>

                                    {item.pendingAmount > 0 ? (
                                        <View style={styles.rentalFooterRow}>
                                            <View style={styles.rentalFooterLeft}>
                                                <Text style={styles.pendingAmountText}>
                                                    {t("equipment.pendingReceiveLabel")}: {formatRupees(item.pendingAmount)}
                                                </Text>
                                                {item.receivedAmount > 0 ? (
                                                    <Text style={styles.partialReceivedText}>
                                                        • {t("equipment.totalReceivedLabel")}: {formatRupees(item.receivedAmount)}
                                                    </Text>
                                                ) : null}
                                            </View>

                                            <Pressable
                                                onPress={(e) => {
                                                    e.stopPropagation();
                                                    setSelectedBillForPay(item);
                                                }}
                                                style={styles.receiveBtn}
                                                hitSlop={6}
                                            >
                                                <Wallet size={12} color={COLORS.equipmentPrimary} />
                                                <Text style={styles.receiveBtnText}>{t("equipment.receiveActionBtn")}</Text>
                                                <ChevronRight size={12} color={COLORS.equipmentPrimary} strokeWidth={2.5} />
                                            </Pressable>
                                        </View>
                                    ) : null}
                                </ScalePressable>
                            </FadeInSlide>
                        );
                    }}
                    ListEmptyComponent={
                        <AppCard style={styles.emptyCard}>
                            <View style={styles.emptyIconBox}>
                                <Users size={26} color={COLORS.warning} />
                            </View>
                            <Text style={styles.emptyTitle}>{allItems.length === 0 ? t("equipment.rentalsEmptyTitle") : t("equipment.partyDetailEmptyFiltered")}</Text>
                        </AppCard>
                    }
                />
            )}

            {selectedBillForPay ? (
                <PaymentModal
                    visible={Boolean(selectedBillForPay)}
                    onClose={() => setSelectedBillForPay(null)}
                    targetType={PAYMENT_TARGET_TYPE.EQUIPMENT_RENTAL}
                    targetId={selectedBillForPay.id}
                    title={`${displayName} • ${selectedBillForPay.workTitle}`}
                    maxAmount={Number(selectedBillForPay.pendingAmount || 0)}
                    farmYearId={activeFarmYear?.id}
                    direction={PAYMENT_DIRECTION.IN}
                    onSuccess={() => void handlePaymentSuccess()}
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
        fontSize: FONT_SIZES.lg,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    headerSubRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
        flexWrap: "wrap",
    },
    headerMetaChip: {
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
    },
    headerSubText: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        fontWeight: "600",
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
    contactActionsRow: {
        flexDirection: "row",
        gap: SPACING.xs + 2,
    },
    contactActionBtn: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        backgroundColor: COLORS.surface,
        borderWidth: 1,
        borderColor: COLORS.border,
        borderRadius: RADIUS.md,
        paddingVertical: 7,
    },
    contactActionBtnText: {
        fontSize: FONT_SIZES.xs + 1,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    shareActionBtn: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        backgroundColor: COLORS.successTint,
        borderWidth: 1,
        borderColor: "#BBF7D0",
        borderRadius: RADIUS.md,
        paddingVertical: 7,
    },
    shareActionBtnText: {
        fontSize: FONT_SIZES.xs + 1,
        fontWeight: "700",
        color: COLORS.success,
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
        color: COLORS.equipmentPrimary,
        fontWeight: "800",
    },
    subHeaderRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.xs + 2,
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
    rentalCard: {
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.md + 2,
        borderWidth: 1,
        borderColor: COLORS.border,
        paddingHorizontal: SPACING.md - 2,
        paddingVertical: SPACING.sm + 2,
        marginBottom: SPACING.xs + 3,
        gap: SPACING.xs + 2,
        shadowColor: "#1F2937",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.03,
        shadowRadius: 2,
        elevation: 1,
    },
    rentalTopRow: {
        flexDirection: "row",
        alignItems: "flex-start",
        gap: SPACING.sm,
    },
    rentalTitleCol: {
        flex: 1,
        gap: 4,
    },
    rentalTitle: {
        fontSize: FONT_SIZES.md - 1,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    rentalMetaRow: {
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 6,
    },
    equipTag: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: COLORS.slateTagBg,
        borderRadius: RADIUS.pill,
        paddingHorizontal: 7,
        paddingVertical: 2,
    },
    equipTagText: {
        fontSize: 11,
        fontWeight: "700",
        color: COLORS.slateTagText,
    },
    unitMetaText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    rentalAmountCol: {
        alignItems: "flex-end",
        gap: 3,
    },
    amountArrowRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 2,
    },
    rentalTotal: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    statusPill: {
        borderRadius: RADIUS.pill,
        paddingHorizontal: 7,
        paddingVertical: 1.5,
    },
    statusText: {
        fontSize: 10.5,
        fontWeight: "700",
    },
    rentalFooterRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        backgroundColor: COLORS.background,
        borderRadius: RADIUS.md,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 6,
        gap: SPACING.sm,
    },
    rentalFooterLeft: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 5,
    },
    pendingAmountText: {
        fontSize: 12,
        fontWeight: "800",
        color: COLORS.warning,
    },
    dateChip: {
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
    },
    dateText: {
        fontSize: 11.5,
        color: COLORS.textSecondary,
        fontWeight: "600",
    },
    partialReceivedText: {
        fontSize: 11.5,
        fontWeight: "700",
        color: COLORS.success,
    },
    receiveBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: COLORS.equipmentPrimarySoft,
        borderWidth: 1,
        borderColor: COLORS.equipmentPrimaryBorder,
        borderRadius: RADIUS.pill,
        paddingHorizontal: 10,
        paddingVertical: 5,
    },
    receiveBtnText: {
        fontSize: 11.5,
        fontWeight: "800",
        color: COLORS.equipmentPrimary,
    },
    emptyCard: {
        padding: SPACING.lg,
        alignItems: "center",
        gap: SPACING.sm,
        marginTop: SPACING.sm,
    },
    emptyIconBox: {
        width: 52,
        height: 52,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.warningTint,
        justifyContent: "center",
        alignItems: "center",
    },
    emptyTitle: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.textSecondary,
        textAlign: "center",
    },
});
