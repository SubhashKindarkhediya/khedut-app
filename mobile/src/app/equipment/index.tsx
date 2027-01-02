import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { ArrowDownLeft, ArrowLeft, ArrowUpRight, ChevronRight, Clock, Plus, Tractor, UserCheck, Users, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { AppButton, AppCard, FadeInSlide, FarmYearSwitcher, ScalePressable, ScreenWrapper, ViewingOldYearBanner } from "@/components/ui";
import { COLORS, COMMON_STATUS, CONTACT_TYPE, FONT_SIZES, PAYMENT_DIRECTION, PAYMENT_TARGET_TYPE, RADIUS, ROUTES, SPACING, TOUCH_TARGET } from "@/constants";
import { RentalCard } from "@/modules/equipment/RentalCard";
import { PaymentModal } from "@/modules/farming/PaymentModal";
import { contactService, equipmentRentalService, equipmentReportService, equipmentService } from "@/services";
import { useAppStore } from "@/store";
import type { IEquipmentRental } from "@/types";
import { formatRupees, getActiveContactsList } from "@/utils";

interface IDriverOption {
    id: string;
    name: string;
    phone?: string | null;
    balancePayable?: number;
}

export default function EquipmentHubScreen() {
    const { t } = useTranslation();
    const activeFarmYear = useAppStore((state) => state.activeFarmYear);

    const [selectedRentalForPay, setSelectedRentalForPay] = useState<IEquipmentRental | null>(null);
    const [driverPickerOpen, setDriverPickerOpen] = useState(false);
    const [selectedDriverForPay, setSelectedDriverForPay] = useState<IDriverOption | null>(null);

    const {
        data: equipments = [],
        isLoading: isLoadingEquipments,
        refetch: refetchEquipments,
        isRefetching: isRefetchingEquipments,
    } = useQuery({
        queryKey: ["equipments"],
        queryFn: () => equipmentService.getAll(),
    });

    const {
        data: rentals = [],
        refetch: refetchRentals,
        isRefetching: isRefetchingRentals,
    } = useQuery({
        queryKey: ["equipmentRentals", activeFarmYear?.id],
        queryFn: () => equipmentRentalService.getAll(activeFarmYear?.id ? { farmYearId: activeFarmYear.id } : undefined),
    });

    const {
        data: dashboard,
        refetch: refetchDashboard,
        isRefetching: isRefetchingDashboard,
    } = useQuery({
        queryKey: ["equipmentReport", "dashboard", activeFarmYear?.id],
        queryFn: () => equipmentReportService.getDashboard(activeFarmYear?.id ? { farmYearId: activeFarmYear.id } : undefined),
        enabled: equipments.length > 0,
    });

    const { data: partyReport, refetch: refetchParties } = useQuery({
        queryKey: ["equipmentReport", "partyLedger", activeFarmYear?.id],
        queryFn: () => equipmentReportService.getPartyLedger(activeFarmYear?.id ? { farmYearId: activeFarmYear.id } : undefined),
        enabled: equipments.length > 0,
    });

    const { data: driverReport, refetch: refetchDrivers } = useQuery({
        queryKey: ["equipmentReport", "driverLedger", activeFarmYear?.id],
        queryFn: () => equipmentReportService.getDriverLedger(activeFarmYear?.id ? { farmYearId: activeFarmYear.id } : undefined),
        enabled: equipments.length > 0,
    });

    const { data: contacts = [] } = useQuery({
        queryKey: ["contacts"],
        queryFn: () => contactService.getAll(),
    });

    const activeEquipmentsCount = useMemo(() => equipments.filter((e) => e.status === COMMON_STATUS.ACTIVE).length, [equipments]);
    const recentRentals = useMemo(() => rentals.slice(0, 5), [rentals]);

    const driverPayoutCandidates = useMemo(() => {
        const byId = new Map<string, IDriverOption>();
        for (const d of driverReport?.drivers || []) {
            byId.set(d.driverContactId, {
                id: d.driverContactId,
                name: d.driverName,
                phone: d.phone,
                balancePayable: d.balancePayable,
            });
        }
        for (const c of getActiveContactsList(contacts)) {
            if (!c.isSelf && c.contactType === CONTACT_TYPE.DRIVER && !byId.has(c.id)) {
                byId.set(c.id, { id: c.id, name: c.name, phone: c.phone });
            }
        }
        return Array.from(byId.values());
    }, [driverReport, contacts]);

    const handleRefreshAll = () => {
        void refetchEquipments();
        void refetchRentals();
        void refetchDashboard();
        void refetchParties();
        void refetchDrivers();
    };

    const isRefreshing = isRefetchingEquipments || isRefetchingRentals || isRefetchingDashboard;
    const showOnboarding = !isLoadingEquipments && equipments.length === 0;

    const totals = dashboard?.totals ?? {
        totalRentalIncome: 0,
        totalReceivedIncome: 0,
        totalPendingReceive: 0,
        totalRunningExpense: 0,
        totalExpensePaid: 0,
        totalExpensePending: 0,
        totalDriverTripFees: 0,
        totalDriverSalary: 0,
        totalDriverCost: 0,
        totalAllExpenses: 0,
        netProfit: 0,
        totalDriverPayoutsGiven: 0,
    };

    const counts = dashboard?.counts ?? {
        equipmentsCount: equipments.length,
        rentalsCount: rentals.length,
        expensesCount: 0,
        totalDurationMinutes: 0,
        totalHoursWorked: 0,
    };

    const pendingPartiesCount = useMemo(() => (partyReport?.parties || []).filter((p) => p.totalPending > 0).length, [partyReport]);
    const totalPartiesCount = partyReport?.totals.partiesCount ?? 0;
    const totalPendingPartyDue = partyReport?.totals.totalPending ?? totals.totalPendingReceive;
    const driversCount = driverReport?.totals.driversCount ?? 0;
    const totalDriverPayable = driverReport?.totals.totalBalancePayable ?? 0;
    const isProfit = totals.netProfit >= 0;

    const handleQuickPayoutPress = () => {
        if (driverPayoutCandidates.length === 0) {
            router.push(ROUTES.EQUIPMENT_DRIVER_LEDGER);
            return;
        }
        if (driverPayoutCandidates.length === 1) {
            setSelectedDriverForPay(driverPayoutCandidates[0]);
            return;
        }
        setDriverPickerOpen(true);
    };

    return (
        <ScreenWrapper padded={false}>
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
                    <ArrowLeft size={22} color={COLORS.textPrimary} />
                </Pressable>
                <View style={styles.headerIconBadge}>
                    <Tractor size={22} color={COLORS.equipmentPrimary} />
                </View>
                <View style={styles.headerTextCol}>
                    <Text style={styles.headerTitle} numberOfLines={1}>
                        {t("equipment.title")}
                    </Text>
                    <Text style={styles.headerSubtitle} numberOfLines={1}>
                        {t("equipment.headerSubtitle")}
                    </Text>
                </View>
                <FarmYearSwitcher />
            </View>

            {isLoadingEquipments && equipments.length === 0 ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={COLORS.equipmentPrimary} />
                </View>
            ) : (
                <ScrollView
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                    refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefreshAll} tintColor={COLORS.equipmentPrimary} />}
                >
                    <ViewingOldYearBanner />

                    {showOnboarding ? (
                        <FadeInSlide offsetY={12}>
                            <AppCard style={styles.onboardingCard}>
                                <Text style={styles.onboardingTitle}>{t("equipment.onboardingTitle")}</Text>
                                <Text style={styles.onboardingSubtitle}>{t("equipment.onboardingSubtitle")}</Text>

                                <Pressable onPress={() => router.push(ROUTES.EQUIPMENT_FORM)} style={styles.stepRow}>
                                    <View style={[styles.stepBadge, styles.stepBadgeActive]}>
                                        <Text style={styles.stepNumberActive}>1</Text>
                                    </View>
                                    <View style={styles.stepTextCol}>
                                        <Text style={styles.stepTitle}>{t("equipment.step1Title")}</Text>
                                        <Text style={styles.stepDesc}>{t("equipment.step1Desc")}</Text>
                                    </View>
                                    <ChevronRight size={18} color={COLORS.textMuted} />
                                </Pressable>

                                <Pressable onPress={() => router.push(ROUTES.EQUIPMENT_FORM)} style={[styles.stepRow, styles.stepRowLast]}>
                                    <View style={[styles.stepBadge, styles.stepBadgePending]}>
                                        <Text style={styles.stepNumberPending}>2</Text>
                                    </View>
                                    <View style={styles.stepTextCol}>
                                        <Text style={styles.stepTitle}>{t("equipment.step2Title")}</Text>
                                        <Text style={styles.stepDesc}>{t("equipment.step2Desc")}</Text>
                                    </View>
                                    <ChevronRight size={18} color={COLORS.textMuted} />
                                </Pressable>

                                <AppButton title={t("equipment.addFirstBtn")} onPress={() => router.push(ROUTES.EQUIPMENT_FORM)} primaryColor={COLORS.equipmentPrimary} style={styles.onboardingCta} />
                            </AppCard>
                        </FadeInSlide>
                    ) : (
                        <>
                            <View style={styles.sectionHeaderBlock}>
                                <Text style={styles.sectionTitleFirst}>{t("equipment.mastersTitle")}</Text>
                                <Text style={styles.sectionSubtitle}>{t("equipment.mastersSubtitle")}</Text>
                            </View>
                            <View style={styles.mastersRow}>
                                <ScalePressable onPress={() => router.push(ROUTES.EQUIPMENT_LIST)} style={styles.flexOne} contentStyle={[styles.masterBox, styles.masterBoxEquip]}>
                                    <View style={styles.masterBoxTop}>
                                        <View style={styles.masterBoxIcon}>
                                            <Tractor size={15} color={COLORS.equipmentPrimary} />
                                        </View>
                                        <View style={styles.masterBoxArrow}>
                                            <ChevronRight size={12} color={COLORS.equipmentPrimary} />
                                        </View>
                                    </View>
                                    <Text style={styles.masterBoxTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
                                        {t("equipment.masterEquipments")}
                                    </Text>
                                    <Text style={styles.masterBoxSub} numberOfLines={1}>
                                        {activeEquipmentsCount > 0 ? `${activeEquipmentsCount} ${t("equipment.activeStatus")}` : t("equipment.equipmentsSubZero")}
                                    </Text>
                                    <View style={styles.masterBoxBadge}>
                                        <Text style={[styles.masterBoxBadgeText, { color: COLORS.equipmentPrimary }]} numberOfLines={1}>
                                            {equipments.length > 0 ? t("equipment.equipmentsSub", { count: equipments.length }) : t("equipment.equipmentsSubZero")}
                                        </Text>
                                    </View>
                                </ScalePressable>

                                <ScalePressable
                                    onPress={() => router.push({ pathname: ROUTES.EQUIPMENT_PARTY_LEDGER, params: { initialFilter: "PENDING" } })}
                                    style={styles.flexOne}
                                    contentStyle={[styles.masterBox, styles.masterBoxParty]}
                                >
                                    <View style={styles.masterBoxTop}>
                                        <View style={styles.masterBoxIcon}>
                                            <Clock size={15} color={COLORS.warning} />
                                        </View>
                                        <View style={styles.masterBoxArrow}>
                                            <ChevronRight size={12} color={COLORS.warning} />
                                        </View>
                                    </View>
                                    <Text style={styles.masterBoxTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
                                        {t("equipment.masterParties")}
                                    </Text>
                                    <Text style={styles.masterBoxSub} numberOfLines={1}>
                                        {totalPendingPartyDue > 0 ? t("equipment.partiesSub", { amount: formatRupees(totalPendingPartyDue) }) : t("equipment.partiesSubZero")}
                                    </Text>
                                    <View style={styles.masterBoxBadge}>
                                        <Text style={[styles.masterBoxBadgeText, { color: COLORS.warning }]} numberOfLines={1}>
                                            {pendingPartiesCount > 0 ? t("equipment.tripsCountBadge", { count: pendingPartiesCount }) : t("equipment.partiesSubZero")}
                                        </Text>
                                    </View>
                                </ScalePressable>

                                <ScalePressable onPress={() => router.push(ROUTES.EQUIPMENT_DRIVER_LEDGER)} style={styles.flexOne} contentStyle={[styles.masterBox, styles.masterBoxDriver]}>
                                    <View style={styles.masterBoxTop}>
                                        <View style={styles.masterBoxIcon}>
                                            <Users size={15} color={COLORS.driverPurple} />
                                        </View>
                                        <View style={styles.masterBoxArrow}>
                                            <ChevronRight size={12} color={COLORS.driverPurple} />
                                        </View>
                                    </View>
                                    <Text style={styles.masterBoxTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
                                        {t("equipment.masterDrivers")}
                                    </Text>
                                    <Text style={styles.masterBoxSub} numberOfLines={1}>
                                        {totalDriverPayable > 0 ? formatRupees(totalDriverPayable) : t("equipment.driversSubZero")}
                                    </Text>
                                    <View style={styles.masterBoxBadge}>
                                        <Text style={[styles.masterBoxBadgeText, { color: COLORS.driverPurple }]} numberOfLines={1}>
                                            {driversCount > 0 ? t("equipment.driversSub", { count: driversCount }) : t("equipment.driversSubZero")}
                                        </Text>
                                    </View>
                                </ScalePressable>
                            </View>

                            <Text style={styles.sectionTitle}>{t("equipment.quickEntryTitle")}</Text>
                            <View style={styles.quickEntryRow}>
                                <ScalePressable onPress={() => router.push(ROUTES.EQUIPMENT_RENTAL_FORM)} style={styles.flexOne} contentStyle={styles.quickActionBtn}>
                                    <View style={[styles.quickPlusCircle, { backgroundColor: COLORS.success }]}>
                                        <Plus size={14} color={COLORS.textOnPrimary} />
                                    </View>
                                    <Text style={styles.quickActionText} numberOfLines={1}>
                                        {t("equipment.quickRental")}
                                    </Text>
                                </ScalePressable>

                                <ScalePressable onPress={() => router.push(ROUTES.EQUIPMENT_EXPENSE_FORM)} style={styles.flexOne} contentStyle={styles.quickActionBtn}>
                                    <View style={[styles.quickPlusCircle, { backgroundColor: COLORS.danger }]}>
                                        <Plus size={14} color={COLORS.textOnPrimary} />
                                    </View>
                                    <Text style={styles.quickActionText} numberOfLines={1}>
                                        {t("equipment.quickExpense")}
                                    </Text>
                                </ScalePressable>

                                <ScalePressable onPress={handleQuickPayoutPress} style={styles.flexOne} contentStyle={styles.quickActionBtn}>
                                    <View style={[styles.quickPlusCircle, { backgroundColor: COLORS.driverPurple }]}>
                                        <Plus size={14} color={COLORS.textOnPrimary} />
                                    </View>
                                    <Text style={styles.quickActionText} numberOfLines={1}>
                                        {t("equipment.quickPayout")}
                                    </Text>
                                </ScalePressable>
                            </View>

                            <Text style={styles.sectionTitle}>{t("equipment.ledgersTitle")}</Text>
                            <View style={styles.menuCard}>
                                <Pressable onPress={() => router.push(ROUTES.EQUIPMENT_RENTALS)} style={styles.menuRow}>
                                    <View style={[styles.menuIconWrap, { backgroundColor: COLORS.successTint }]}>
                                        <ArrowDownLeft size={18} color={COLORS.success} />
                                    </View>
                                    <View style={styles.menuTextCol}>
                                        <Text style={styles.menuTitle}>{t("equipment.menuRentals")}</Text>
                                        <Text style={styles.menuSub} numberOfLines={1}>
                                            {t("equipment.menuRentalsSub", { count: counts.rentalsCount, amount: formatRupees(totals.totalRentalIncome) })}
                                        </Text>
                                    </View>
                                    <View style={[styles.menuNeutralPill, { backgroundColor: COLORS.successTint }]}>
                                        <Text style={[styles.menuNeutralPillText, { color: COLORS.success }]}>{formatRupees(totals.totalRentalIncome)}</Text>
                                    </View>
                                    <ChevronRight size={17} color={COLORS.textMuted} />
                                </Pressable>

                                <View style={styles.menuDivider} />

                                <Pressable onPress={() => router.push(ROUTES.EQUIPMENT_EXPENSES)} style={styles.menuRow}>
                                    <View style={[styles.menuIconWrap, { backgroundColor: COLORS.dangerTint }]}>
                                        <ArrowUpRight size={18} color={COLORS.danger} />
                                    </View>
                                    <View style={styles.menuTextCol}>
                                        <Text style={styles.menuTitle}>{t("equipment.menuExpenses")}</Text>
                                        <Text style={styles.menuSub} numberOfLines={1}>
                                            {t("equipment.menuExpensesSub", { count: counts.expensesCount, amount: formatRupees(totals.totalRunningExpense) })}
                                        </Text>
                                    </View>
                                    <View style={styles.menuNeutralPill}>
                                        <Text style={styles.menuNeutralPillText}>{formatRupees(totals.totalAllExpenses)}</Text>
                                    </View>
                                    <ChevronRight size={17} color={COLORS.textMuted} />
                                </Pressable>

                                <View style={styles.menuDivider} />

                                <Pressable onPress={() => router.push(ROUTES.EQUIPMENT_PARTY_LEDGER)} style={styles.menuRow}>
                                    <View style={[styles.menuIconWrap, { backgroundColor: COLORS.warningTint }]}>
                                        <Clock size={18} color={COLORS.warning} />
                                    </View>
                                    <View style={styles.menuTextCol}>
                                        <Text style={styles.menuTitle}>{t("equipment.menuPartyLedger")}</Text>
                                        <Text style={styles.menuSub} numberOfLines={1}>
                                            {t("equipment.menuPartyLedgerSub", { count: totalPartiesCount, amount: formatRupees(totalPendingPartyDue) })}
                                        </Text>
                                    </View>
                                    <ChevronRight size={17} color={COLORS.textMuted} />
                                </Pressable>

                                <View style={styles.menuDivider} />

                                <Pressable onPress={() => router.push(ROUTES.EQUIPMENT_DRIVER_LEDGER)} style={styles.menuRow}>
                                    <View style={[styles.menuIconWrap, { backgroundColor: COLORS.driverPurpleTint }]}>
                                        <UserCheck size={18} color={COLORS.driverPurple} />
                                    </View>
                                    <View style={styles.menuTextCol}>
                                        <Text style={styles.menuTitle}>{t("equipment.menuDriverLedger")}</Text>
                                        <Text style={styles.menuSub} numberOfLines={1}>
                                            {t("equipment.menuDriverLedgerSub", { count: driversCount, amount: formatRupees(totalDriverPayable) })}
                                        </Text>
                                    </View>
                                    <ChevronRight size={17} color={COLORS.textMuted} />
                                </Pressable>
                            </View>

                            <AppCard style={styles.summaryCard}>
                                <View style={styles.summaryTopRow}>
                                    <Text style={styles.summaryTitle}>{t("equipment.netSummaryCardTitle")}</Text>
                                    {counts.totalHoursWorked > 0 ? <Text style={styles.hoursPill}>{t("equipment.hoursWorked", { hours: counts.totalHoursWorked })}</Text> : null}
                                </View>
                                <View style={styles.summaryMetricsRow}>
                                    <View style={styles.summaryCol}>
                                        <Text style={styles.summaryLabel}>{t("equipment.totalIncome")}</Text>
                                        <Text style={[styles.summaryVal, { color: COLORS.success }]}>{formatRupees(totals.totalRentalIncome)}</Text>
                                    </View>
                                    <View style={styles.summaryVDivider} />
                                    <View style={styles.summaryCol}>
                                        <Text style={styles.summaryLabel}>{t("equipment.totalExpense")}</Text>
                                        <Text style={[styles.summaryVal, { color: COLORS.danger }]}>{formatRupees(totals.totalAllExpenses)}</Text>
                                    </View>
                                    <View style={styles.summaryVDivider} />
                                    <View style={styles.summaryCol}>
                                        <Text style={styles.summaryLabel}>{isProfit ? t("equipment.netProfitLabel") : t("equipment.netLossLabel")}</Text>
                                        <Text style={[styles.summaryVal, { color: isProfit ? COLORS.equipmentPrimary : COLORS.danger }]}>
                                            {formatRupees(isProfit ? totals.netProfit : Math.abs(totals.netProfit))}
                                        </Text>
                                    </View>
                                </View>
                            </AppCard>

                            {recentRentals.length > 0 ? (
                                <>
                                    <View style={styles.recentHeaderRow}>
                                        <Text style={styles.sectionTitle}>{t("equipment.recentRentalsTitle")}</Text>
                                        <Pressable onPress={() => router.push(ROUTES.EQUIPMENT_RENTALS)} hitSlop={8}>
                                            <Text style={styles.viewAllText}>{t("equipment.viewAll")}</Text>
                                        </Pressable>
                                    </View>
                                    <View style={styles.recentList}>
                                        {recentRentals.map((rental) => (
                                            <RentalCard
                                                key={rental.id}
                                                rental={rental}
                                                onPress={() => router.push({ pathname: ROUTES.EQUIPMENT_RENTAL_DETAIL, params: { id: rental.id } })}
                                                onReceivePress={Number(rental.pendingAmount || 0) > 0 ? () => setSelectedRentalForPay(rental) : undefined}
                                            />
                                        ))}
                                    </View>
                                </>
                            ) : null}
                        </>
                    )}
                </ScrollView>
            )}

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

            <Modal visible={driverPickerOpen} transparent animationType="slide" onRequestClose={() => setDriverPickerOpen(false)}>
                <View style={styles.modalBackdrop}>
                    <Pressable style={StyleSheet.absoluteFill} onPress={() => setDriverPickerOpen(false)} />
                    <View style={styles.modalSheet}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>{t("equipment.driverPayoutTitle")}</Text>
                            <Pressable onPress={() => setDriverPickerOpen(false)} hitSlop={8}>
                                <X size={20} color={COLORS.textSecondary} />
                            </Pressable>
                        </View>
                        <ScrollView contentContainerStyle={styles.modalBody}>
                            {driverPayoutCandidates.map((driver) => (
                                <Pressable
                                    key={driver.id}
                                    onPress={() => {
                                        setDriverPickerOpen(false);
                                        setSelectedDriverForPay(driver);
                                    }}
                                    style={styles.driverRow}
                                >
                                    <View style={styles.driverInfoCol}>
                                        <Text style={styles.driverName}>{driver.name}</Text>
                                        {driver.phone ? <Text style={styles.driverPhone}>{driver.phone}</Text> : null}
                                    </View>
                                    {typeof driver.balancePayable === "number" ? (
                                        <Text style={[styles.driverBalance, { color: driver.balancePayable > 0 ? COLORS.warning : COLORS.equipmentPrimary }]}>
                                            {driver.balancePayable >= 0 ? formatRupees(driver.balancePayable) : formatRupees(Math.abs(driver.balancePayable))}
                                        </Text>
                                    ) : null}
                                    <ChevronRight size={16} color={COLORS.textMuted} />
                                </Pressable>
                            ))}
                        </ScrollView>
                    </View>
                </View>
            </Modal>

            {selectedDriverForPay ? (
                <PaymentModal
                    visible={Boolean(selectedDriverForPay)}
                    onClose={() => setSelectedDriverForPay(null)}
                    targetType={PAYMENT_TARGET_TYPE.EQUIPMENT_DRIVER}
                    targetId={selectedDriverForPay.id}
                    title={selectedDriverForPay.name}
                    maxAmount={0}
                    unbounded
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
        paddingVertical: SPACING.md,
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
    headerIconBadge: {
        width: 38,
        height: 38,
        borderRadius: RADIUS.md,
        backgroundColor: COLORS.equipmentPrimaryTint,
        justifyContent: "center",
        alignItems: "center",
    },
    headerTextCol: {
        flex: 1,
        gap: 1,
    },
    headerTitle: {
        fontSize: FONT_SIZES.lg,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    headerSubtitle: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        fontWeight: "500",
    },
    center: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
    },
    scrollContent: {
        padding: SPACING.md,
        paddingBottom: SPACING.xxl,
        gap: SPACING.md,
    },
    onboardingCard: {
        padding: SPACING.lg,
        gap: SPACING.sm,
    },
    onboardingTitle: {
        fontSize: FONT_SIZES.xl,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    onboardingSubtitle: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.textSecondary,
        marginBottom: SPACING.xs,
    },
    stepRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
        paddingVertical: SPACING.sm,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.border,
    },
    stepRowLast: {
        borderBottomWidth: 0,
    },
    stepBadge: {
        width: 28,
        height: 28,
        borderRadius: RADIUS.pill,
        justifyContent: "center",
        alignItems: "center",
    },
    stepBadgeActive: {
        backgroundColor: COLORS.equipmentPrimary,
    },
    stepBadgePending: {
        backgroundColor: COLORS.surfaceMuted,
    },
    stepNumberActive: {
        color: COLORS.textOnPrimary,
        fontSize: FONT_SIZES.sm,
        fontWeight: "800",
    },
    stepNumberPending: {
        color: COLORS.textSecondary,
        fontSize: FONT_SIZES.sm,
        fontWeight: "800",
    },
    stepTextCol: {
        flex: 1,
        gap: 2,
    },
    stepTitle: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    stepDesc: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
    },
    onboardingCta: {
        marginTop: SPACING.sm,
    },
    sectionHeaderBlock: {
        gap: 2,
    },
    sectionTitleFirst: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    sectionSubtitle: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
    },
    sectionTitle: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    mastersRow: {
        flexDirection: "row",
        gap: SPACING.sm,
    },
    flexOne: {
        flex: 1,
    },
    masterBox: {
        borderRadius: RADIUS.lg,
        padding: SPACING.sm,
        gap: 5,
        borderWidth: 1,
    },
    masterBoxEquip: {
        backgroundColor: COLORS.equipmentPrimaryTint,
        borderColor: COLORS.equipmentPrimaryBorder,
    },
    masterBoxParty: {
        backgroundColor: "#FFF9EE",
        borderColor: "#FCE0A8",
    },
    masterBoxDriver: {
        backgroundColor: COLORS.driverPurpleTint,
        borderColor: COLORS.driverPurpleBorder,
    },
    masterBoxTop: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    masterBoxIcon: {
        width: 28,
        height: 28,
        borderRadius: RADIUS.sm,
        backgroundColor: COLORS.surface,
        justifyContent: "center",
        alignItems: "center",
    },
    masterBoxArrow: {
        width: 20,
        height: 20,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.surface,
        justifyContent: "center",
        alignItems: "center",
    },
    masterBoxTitle: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    masterBoxSub: {
        fontSize: 11,
        color: COLORS.textSecondary,
        fontWeight: "500",
    },
    masterBoxBadge: {
        alignSelf: "flex-start",
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.pill,
        paddingHorizontal: 7,
        paddingVertical: 2,
    },
    masterBoxBadgeText: {
        fontSize: 10,
        fontWeight: "700",
    },
    quickEntryRow: {
        flexDirection: "row",
        gap: SPACING.sm,
    },
    quickActionBtn: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        backgroundColor: COLORS.surface,
        borderWidth: 1,
        borderColor: COLORS.border,
        borderRadius: RADIUS.lg,
        paddingVertical: SPACING.sm + 2,
        paddingHorizontal: SPACING.xs,
    },
    quickPlusCircle: {
        width: 22,
        height: 22,
        borderRadius: RADIUS.pill,
        justifyContent: "center",
        alignItems: "center",
    },
    quickActionText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    menuCard: {
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.lg,
        borderWidth: 1,
        borderColor: COLORS.border,
        overflow: "hidden",
    },
    menuRow: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.sm + 4,
        gap: SPACING.sm,
    },
    menuIconWrap: {
        width: 36,
        height: 36,
        borderRadius: RADIUS.md,
        justifyContent: "center",
        alignItems: "center",
    },
    menuTextCol: {
        flex: 1,
        gap: 2,
    },
    menuTitle: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    menuSub: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
    },
    menuNeutralPill: {
        backgroundColor: COLORS.dangerTint,
        paddingHorizontal: SPACING.sm,
        paddingVertical: 3,
        borderRadius: RADIUS.pill,
    },
    menuNeutralPillText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.danger,
    },
    menuDivider: {
        height: 1,
        backgroundColor: COLORS.border,
        marginLeft: 60,
    },
    summaryCard: {
        padding: SPACING.md,
        gap: SPACING.sm,
    },
    summaryTopRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    summaryTitle: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    hoursPill: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.equipmentPrimary,
        backgroundColor: COLORS.equipmentPrimaryTint,
        paddingHorizontal: SPACING.sm,
        paddingVertical: 2,
        borderRadius: RADIUS.pill,
    },
    summaryMetricsRow: {
        flexDirection: "row",
        alignItems: "center",
    },
    summaryCol: {
        flex: 1,
        alignItems: "center",
        gap: 2,
    },
    summaryVDivider: {
        width: 1,
        height: 30,
        backgroundColor: COLORS.border,
    },
    summaryLabel: {
        fontSize: 11,
        color: COLORS.textSecondary,
        fontWeight: "600",
    },
    summaryVal: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
    },
    recentHeaderRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    viewAllText: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.equipmentPrimary,
    },
    recentList: {
        gap: SPACING.sm,
    },
    modalBackdrop: {
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.45)",
        justifyContent: "flex-end",
    },
    modalSheet: {
        backgroundColor: COLORS.background,
        borderTopLeftRadius: RADIUS.xl,
        borderTopRightRadius: RADIUS.xl,
        maxHeight: "75%",
    },
    modalHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        padding: SPACING.md,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.border,
    },
    modalTitle: {
        fontSize: FONT_SIZES.lg,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    modalBody: {
        padding: SPACING.md,
        gap: SPACING.sm,
    },
    driverRow: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: COLORS.surface,
        borderWidth: 1,
        borderColor: COLORS.border,
        borderRadius: RADIUS.md,
        padding: SPACING.md,
        gap: SPACING.sm,
    },
    driverInfoCol: {
        flex: 1,
        gap: 2,
    },
    driverName: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    driverPhone: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
    },
    driverBalance: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "800",
    },
});
