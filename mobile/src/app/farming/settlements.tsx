import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, ChevronDown, ChevronRight, Handshake, LandPlot, Pencil, Phone, Plus, RefreshCw, Trash2, Users, Wallet, X } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, FlatList, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppButton, AppCard, FadeInSlide, FarmYearSwitcher, type ISelectOption, ScreenWrapper, ViewingOldYearBanner } from "@/components/ui";
import {
    COLORS,
    EXPENSE_REF_TYPE,
    FONT_SIZES,
    INCOME_CATEGORY,
    LAND_TYPE,
    META_APPROVAL_STATUS,
    META_MEMBER_TYPE,
    META_RECORD_TYPE,
    PAYMENT_DIRECTION,
    PAYMENT_STATUS,
    PAYMENT_TARGET_TYPE,
    RADIUS,
    ROUTES,
    SPACING,
    TOUCH_TARGET,
} from "@/constants";
import { PaymentModal } from "@/modules/farming/PaymentModal";
import { SettlementModal } from "@/modules/farming/SettlementModal";
import { contactService, cropService, expenseService, farmService, settlementService, userFarmMetaService } from "@/services";
import { showErrorToast, showSuccessToast, useAppStore } from "@/store";
import type { IExpense, IPartnerSettlement } from "@/types";
import { extractApiErrorMessage, formatDisplayDate, formatRupees, getOpenFarmsForYear } from "@/utils";

type TSettlementsTab = "PARTNERS" | "LEASE";

interface ISettlementModalState {
    initialFromContactId?: string;
    initialToContactId?: string;
    initialAmount?: number;
    editingSettlement?: IPartnerSettlement | null;
}

const LAND_BADGE_COLORS: Record<LAND_TYPE, { bg: string; text: string }> = {
    [LAND_TYPE.OWN]: { bg: COLORS.successTint, text: COLORS.success },
    [LAND_TYPE.LEASED]: { bg: COLORS.warningTint, text: COLORS.warning },
    [LAND_TYPE.SHARECROP]: { bg: COLORS.mintGreenTint, text: COLORS.mintGreen },
};

const PAYMENT_STATUS_COLORS: Record<PAYMENT_STATUS, { bg: string; text: string }> = {
    [PAYMENT_STATUS.PAID]: { bg: COLORS.successTint, text: COLORS.success },
    [PAYMENT_STATUS.PARTIAL]: { bg: COLORS.warningTint, text: COLORS.warning },
    [PAYMENT_STATUS.UNPAID]: { bg: COLORS.dangerTint, text: COLORS.danger },
};

export default function SettlementsScreen() {
    const { t } = useTranslation();
    const insets = useSafeAreaInsets();
    const queryClient = useQueryClient();
    const activeFarmYear = useAppStore((state) => state.activeFarmYear);
    const { defaultFarmId, defaultTab } = useLocalSearchParams<{ defaultFarmId?: string; defaultTab?: TSettlementsTab }>();

    const [activeTab, setActiveTab] = useState<TSettlementsTab>(defaultTab === "LEASE" ? "LEASE" : "PARTNERS");
    const [selectedFarmId, setSelectedFarmId] = useState<string>(defaultFarmId && defaultFarmId !== "ALL" ? defaultFarmId : "");
    const [selectedCropId, setSelectedCropId] = useState<string>("ALL");
    const [farmModalOpen, setFarmModalOpen] = useState(false);
    const [settlementModal, setSettlementModal] = useState<ISettlementModalState | null>(null);
    const [activeLeasePayment, setActiveLeasePayment] = useState<IExpense | null>(null);

    const autoResolvedFarmKeyRef = useRef<string | null>(defaultTab === "PARTNERS" || defaultTab === "LEASE" ? "__EXPLICIT__" : null);

    const {
        data: allFarms = [],
        isLoading: isLoadingFarms,
        refetch: refetchFarms,
    } = useQuery({
        queryKey: ["farms"],
        queryFn: () => farmService.getAll(),
    });

    const farms = useMemo(() => {
        const open = getOpenFarmsForYear(allFarms, activeFarmYear?.id);
        return open.length > 0 ? open : allFarms;
    }, [allFarms, activeFarmYear?.id]);

    useEffect(() => {
        if (farms.length === 0) {
            return;
        }
        const matchedSelected = selectedFarmId ? farms.find((f) => f.id === selectedFarmId) : undefined;
        const resolvedFarm = matchedSelected || farms[0];

        if (!matchedSelected) {
            setSelectedFarmId(resolvedFarm.id);
            setSelectedCropId("ALL");
        }
    }, [farms, selectedFarmId]);

    const selectedFarm = useMemo(() => farms.find((f) => f.id === selectedFarmId) || null, [farms, selectedFarmId]);

    const { data: crops = [] } = useQuery({
        queryKey: ["crops", activeFarmYear?.id],
        queryFn: () => cropService.getAll({ farmYearId: activeFarmYear?.id }),
        enabled: Boolean(activeFarmYear?.id),
    });

    const farmCrops = useMemo(() => crops.filter((c) => c.farmId === selectedFarmId), [crops, selectedFarmId]);

    useEffect(() => {
        if (selectedCropId !== "ALL" && !farmCrops.some((c) => c.id === selectedCropId)) {
            setSelectedCropId("ALL");
        }
    }, [farmCrops, selectedCropId]);

    const { data: contacts = [] } = useQuery({
        queryKey: ["contacts"],
        queryFn: () => contactService.getAll(),
    });

    const contactById = useMemo(() => new Map(contacts.map((c) => [c.id, c])), [contacts]);

    const activeCropFilter = selectedCropId !== "ALL" ? selectedCropId : undefined;

    const {
        data: calcData,
        isLoading: isLoadingCalc,
        isError: isErrorCalc,
        error: calcError,
        refetch: refetchCalc,
        isRefetching: isRefetchingCalc,
    } = useQuery({
        queryKey: ["settlementCalculate", activeFarmYear?.id, selectedFarmId, activeCropFilter ?? "ALL"],
        queryFn: () =>
            settlementService.calculate({
                farmId: selectedFarmId,
                farmYearId: activeFarmYear?.id as string,
                ...(activeCropFilter ? { cropId: activeCropFilter } : {}),
            }),
        enabled: Boolean(activeFarmYear?.id && selectedFarmId && activeTab === "PARTNERS"),
        retry: false,
    });

    const {
        data: settlements = [],
        isLoading: isLoadingHistory,
        refetch: refetchHistory,
        isRefetching: isRefetchingHistory,
    } = useQuery({
        queryKey: ["settlements", activeFarmYear?.id, selectedFarmId, activeCropFilter ?? "ALL"],
        queryFn: () =>
            settlementService.getAll({
                farmYearId: activeFarmYear?.id,
                farmId: selectedFarmId,
                ...(activeCropFilter ? { cropId: activeCropFilter } : {}),
            }),
        enabled: Boolean(activeFarmYear?.id && selectedFarmId && activeTab === "PARTNERS"),
    });

    const {
        data: farmMetas = [],
        isLoading: isLoadingMetas,
        refetch: refetchMetas,
        isRefetching: isRefetchingMetas,
    } = useQuery({
        queryKey: ["userFarmMetas", selectedFarmId, activeFarmYear?.id],
        queryFn: () =>
            userFarmMetaService.getAll({
                farmId: selectedFarmId,
                ...(activeFarmYear?.id ? { farmYearId: activeFarmYear.id } : {}),
                status: META_APPROVAL_STATUS.ACCEPTED,
            }),
        enabled: Boolean(selectedFarmId),
    });

    useEffect(() => {
        if (!selectedFarm || autoResolvedFarmKeyRef.current === "__EXPLICIT__") {
            return;
        }
        const farmYearKey = `${selectedFarm.id}:${activeFarmYear?.id ?? ""}`;
        if (autoResolvedFarmKeyRef.current === farmYearKey) {
            return;
        }

        if (selectedFarm.landType === LAND_TYPE.LEASED) {
            autoResolvedFarmKeyRef.current = farmYearKey;
            setActiveTab("LEASE");
            return;
        }

        if (isLoadingMetas) {
            return;
        }

        const hasLeaseMeta = farmMetas.some((m) => m.metaType === META_RECORD_TYPE.LEASE || m.memberType === META_MEMBER_TYPE.TENANT);
        const hasSharePartner = farmMetas.some(
            (m) => m.metaType === META_RECORD_TYPE.MEMBERSHIP && m.memberType !== META_MEMBER_TYPE.OWNER && !m.isSelfMeta && (Number(m.expenseSharePct) > 0 || Number(m.incomeSharePct) > 0),
        );

        autoResolvedFarmKeyRef.current = farmYearKey;
        setActiveTab(hasLeaseMeta && !hasSharePartner ? "LEASE" : "PARTNERS");
    }, [selectedFarm, activeFarmYear?.id, isLoadingMetas, farmMetas]);

    const {
        data: farmExpenses = [],
        isLoading: isLoadingExpenses,
        refetch: refetchExpenses,
        isRefetching: isRefetchingExpenses,
    } = useQuery({
        queryKey: ["expenses", activeFarmYear?.id, selectedFarmId],
        queryFn: () =>
            expenseService.getAll({
                farmYearId: activeFarmYear?.id,
                farmId: selectedFarmId,
            }),
        enabled: Boolean(activeFarmYear?.id && selectedFarmId && activeTab === "LEASE"),
    });

    const partnerOptions: ISelectOption[] = useMemo(() => {
        if (!calcData?.partners) {
            return [];
        }
        return calcData.partners.map((p) => ({
            value: p.contactId,
            label: p.contactName,
            subtitle: t("settlements.sharePctLine", { exp: p.expenseSharePct, inc: p.incomeSharePct }),
        }));
    }, [calcData?.partners, t]);

    const leaseMetas = useMemo(() => farmMetas.filter((m) => m.metaType === META_RECORD_TYPE.LEASE), [farmMetas]);
    const leaseExpenses = useMemo(() => farmExpenses.filter((e) => e.refType === EXPENSE_REF_TYPE.LEASE), [farmExpenses]);

    const deleteMutation = useMutation({
        mutationFn: (id: string) => settlementService.remove(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["settlementCalculate"] });
            queryClient.invalidateQueries({ queryKey: ["settlements"] });
            queryClient.invalidateQueries({ queryKey: ["dashboard"] });
        },
        onError: (err) => {
            showErrorToast(extractApiErrorMessage(err));
        },
    });

    const syncLeaseMutation = useMutation({
        mutationFn: () =>
            settlementService.syncLeaseRent({
                farmId: selectedFarmId,
                farmYearId: activeFarmYear?.id as string,
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["expenses"] });
            queryClient.invalidateQueries({ queryKey: ["pendingDues"] });
            queryClient.invalidateQueries({ queryKey: ["dashboard"] });
            queryClient.invalidateQueries({ queryKey: ["settlementCalculate"] });
            showSuccessToast(t("settlements.syncLeaseSuccess"));
        },
        onError: (err) => {
            showErrorToast(extractApiErrorMessage(err));
        },
    });

    const handleDeleteSettlement = (item: IPartnerSettlement) => {
        Alert.alert(t("actions.delete"), t("settlements.deleteConfirm", { amount: formatRupees(Number(item.amount)) }), [
            { text: t("common.cancel"), style: "cancel" },
            {
                text: t("actions.delete"),
                style: "destructive",
                onPress: () => deleteMutation.mutate(item.id),
            },
        ]);
    };

    const handleSelectFarm = (farmId: string) => {
        autoResolvedFarmKeyRef.current = null;
        setSelectedFarmId(farmId);
        setSelectedCropId("ALL");
        const targetFarm = farms.find((f) => f.id === farmId);
        if (targetFarm) {
            setActiveTab(targetFarm.landType === LAND_TYPE.LEASED ? "LEASE" : "PARTNERS");
        }
        setFarmModalOpen(false);
    };

    const handleRefresh = () => {
        refetchFarms();
        if (activeTab === "PARTNERS") {
            refetchCalc();
            refetchHistory();
        } else {
            refetchMetas();
            refetchExpenses();
        }
    };

    const isRefreshing = activeTab === "PARTNERS" ? isRefetchingCalc || isRefetchingHistory : isRefetchingMetas || isRefetchingExpenses;

    const getMemberRoleLabel = (memberType: string) =>
        t(`partnerMeta.memberTypes.${memberType}`, {
            defaultValue: t(`contacts.types.${memberType}`, { defaultValue: memberType }),
        });

    const openFarmDetail = () => {
        if (!selectedFarmId) {
            return;
        }
        router.push({ pathname: ROUTES.FARMING_FARM_DETAIL, params: { id: selectedFarmId } });
    };

    return (
        <ScreenWrapper padded={false}>
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
                    <ArrowLeft size={22} color={COLORS.textPrimary} />
                </Pressable>
                <View style={styles.headerTitleWrap}>
                    <Text style={styles.headerTitle} numberOfLines={1}>
                        {t("settlements.title")}
                    </Text>
                </View>
                <FarmYearSwitcher />
            </View>

            {isLoadingFarms ? (
                <View style={styles.centerBox}>
                    <ActivityIndicator size="large" color={COLORS.primary} />
                </View>
            ) : farms.length === 0 ? (
                <View style={styles.emptyWrap}>
                    <AppCard style={styles.emptyCard}>
                        <View style={styles.emptyIconCircle}>
                            <LandPlot size={28} color={COLORS.primary} />
                        </View>
                        <Text style={styles.emptyTitle}>{t("settlements.noFarmsTitle")}</Text>
                        <Text style={styles.emptySub}>{t("settlements.noFarmsSubtitle")}</Text>
                        <AppButton title={t("farms.addFarm")} onPress={() => router.push(ROUTES.FARMING_FARM_FORM)} style={styles.emptyBtn} />
                    </AppCard>
                </View>
            ) : (
                <ScrollView
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                    refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} colors={[COLORS.primary]} tintColor={COLORS.primary} />}
                >
                    <ViewingOldYearBanner />
                    {/* Farm Selector */}
                    <FadeInSlide delay={30}>
                        <Pressable onPress={() => setFarmModalOpen(true)} style={styles.farmPickerBar}>
                            <View style={styles.farmPickerLeft}>
                                <LandPlot size={18} color={COLORS.primary} />
                                <View style={styles.farmPickerTextCol}>
                                    <Text style={styles.farmPickerLabel}>{t("khetiHub.selectFarm")}</Text>
                                    <Text style={styles.farmPickerValue} numberOfLines={1}>
                                        {selectedFarm?.name || t("khetiHub.selectFarm")}
                                    </Text>
                                </View>
                            </View>
                            <View style={styles.farmPickerRight}>
                                {selectedFarm ? (
                                    <View style={[styles.landBadge, { backgroundColor: LAND_BADGE_COLORS[selectedFarm.landType]?.bg || COLORS.surfaceMuted }]}>
                                        <Text style={[styles.landBadgeText, { color: LAND_BADGE_COLORS[selectedFarm.landType]?.text || COLORS.textSecondary }]}>
                                            {t(`farms.landTypes.${selectedFarm.landType}`)}
                                        </Text>
                                    </View>
                                ) : null}
                                <ChevronDown size={18} color={COLORS.textSecondary} />
                            </View>
                        </Pressable>
                    </FadeInSlide>

                    {/* Segmented Tabs */}
                    <FadeInSlide delay={60}>
                        <View style={styles.tabRow}>
                            <Pressable onPress={() => setActiveTab("PARTNERS")} style={[styles.tabPill, activeTab === "PARTNERS" ? styles.tabPillActive : styles.tabPillIdle]}>
                                <Users size={16} color={activeTab === "PARTNERS" ? COLORS.textOnPrimary : COLORS.textSecondary} />
                                <Text style={[styles.tabText, activeTab === "PARTNERS" ? styles.tabTextActive : styles.tabTextIdle]}>{t("settlements.tabPartners")}</Text>
                            </Pressable>
                            <Pressable onPress={() => setActiveTab("LEASE")} style={[styles.tabPill, activeTab === "LEASE" ? styles.tabPillActive : styles.tabPillIdle]}>
                                <Handshake size={16} color={activeTab === "LEASE" ? COLORS.textOnPrimary : COLORS.textSecondary} />
                                <Text style={[styles.tabText, activeTab === "LEASE" ? styles.tabTextActive : styles.tabTextIdle]}>{t("settlements.tabLease")}</Text>
                            </Pressable>
                        </View>
                    </FadeInSlide>

                    {activeTab === "PARTNERS" ? (
                        <>
                            {farmCrops.length > 0 ? (
                                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cropFilterRow}>
                                    <Pressable onPress={() => setSelectedCropId("ALL")} style={[styles.cropChip, selectedCropId === "ALL" ? styles.cropChipActive : styles.cropChipIdle]}>
                                        <Text style={[styles.cropChipText, selectedCropId === "ALL" ? styles.cropChipTextActive : styles.cropChipTextIdle]}>{t("settlements.allCropsFilter")}</Text>
                                    </Pressable>
                                    {farmCrops.map((crop) => {
                                        const selected = selectedCropId === crop.id;
                                        return (
                                            <Pressable key={crop.id} onPress={() => setSelectedCropId(crop.id)} style={[styles.cropChip, selected ? styles.cropChipActive : styles.cropChipIdle]}>
                                                <Text style={[styles.cropChipText, selected ? styles.cropChipTextActive : styles.cropChipTextIdle]}>{crop.cropName}</Text>
                                            </Pressable>
                                        );
                                    })}
                                </ScrollView>
                            ) : null}

                            {isLoadingCalc ? (
                                <View style={styles.sectionLoader}>
                                    <ActivityIndicator size="large" color={COLORS.primary} />
                                </View>
                            ) : isErrorCalc ? (
                                <AppCard style={styles.emptyCard}>
                                    <Text style={styles.errorText}>{extractApiErrorMessage(calcError)}</Text>
                                    <AppButton title={t("settlements.openFarmDetailBtn")} variant="outline" onPress={openFarmDetail} style={styles.emptyBtn} />
                                </AppCard>
                            ) : calcData?.isSoloFarm ? (
                                <AppCard style={styles.emptyCard}>
                                    <View style={styles.emptyIconCircle}>
                                        <Users size={28} color={COLORS.primary} />
                                    </View>
                                    <Text style={styles.emptyTitle}>{t("settlements.soloFarmTitle")}</Text>
                                    <Text style={styles.emptySub}>{t("settlements.soloFarmSubtitle")}</Text>
                                    <AppButton title={t("settlements.openFarmDetailBtn")} onPress={openFarmDetail} style={styles.emptyBtn} />
                                </AppCard>
                            ) : calcData ? (
                                <>
                                    {/* Summary Strip */}
                                    <FadeInSlide delay={90}>
                                        <AppCard style={styles.summaryCard}>
                                            <View style={styles.summaryCol}>
                                                <Text style={styles.summaryLabel}>{t("settlements.summaryPaidExp")}</Text>
                                                <Text style={styles.summaryValExpense}>{formatRupees(calcData.totals.totalPaidExpenses)}</Text>
                                            </View>
                                            <View style={styles.summaryDivider} />
                                            <View style={styles.summaryCol}>
                                                <Text style={styles.summaryLabel}>{t("settlements.summaryRecInc")}</Text>
                                                <Text style={styles.summaryValIncome}>{formatRupees(calcData.totals.totalReceivedIncome)}</Text>
                                            </View>
                                            <View style={styles.summaryDivider} />
                                            <View style={styles.summaryCol}>
                                                <Text style={styles.summaryLabel}>{t("settlements.summarySettled")}</Text>
                                                <Text style={styles.summaryValPrimary}>{formatRupees(calcData.totals.totalSettled)}</Text>
                                            </View>
                                        </AppCard>
                                    </FadeInSlide>

                                    {/* Who Owes Whom (Transfers) */}
                                    <FadeInSlide delay={120}>
                                        <View style={styles.sectionHeaderRow}>
                                            <Text style={styles.sectionTitle}>{t("settlements.transfersTitle")}</Text>
                                            {partnerOptions.length >= 2 ? (
                                                <Pressable onPress={() => setSettlementModal({ editingSettlement: null })} style={styles.inlineActionBtn}>
                                                    <Plus size={14} color={COLORS.primary} />
                                                    <Text style={styles.inlineActionText}>{t("settlements.addSettlementBtn").replace(/^\+\s*/, "")}</Text>
                                                </Pressable>
                                            ) : null}
                                        </View>

                                        {calcData.transfers.length === 0 ? (
                                            <AppCard style={styles.balancedCard}>
                                                <CheckCircle2 size={20} color={COLORS.success} />
                                                <Text style={styles.balancedText}>{t("settlements.allSettledHint")}</Text>
                                            </AppCard>
                                        ) : (
                                            calcData.transfers.map((tr) => (
                                                <AppCard key={`${tr.fromContactId}-${tr.toContactId}`} style={styles.transferCard}>
                                                    <View style={styles.transferTop}>
                                                        <View style={styles.transferParties}>
                                                            <Text style={styles.transferName} numberOfLines={1}>
                                                                {tr.fromName}
                                                            </Text>
                                                            <ArrowRight size={15} color={COLORS.textMuted} />
                                                            <Text style={styles.transferName} numberOfLines={1}>
                                                                {tr.toName}
                                                            </Text>
                                                        </View>
                                                        <Text style={styles.transferAmount}>{formatRupees(tr.amount)}</Text>
                                                    </View>
                                                    <View style={styles.transferFooter}>
                                                        <Pressable
                                                            onPress={() =>
                                                                setSettlementModal({
                                                                    initialFromContactId: tr.fromContactId,
                                                                    initialToContactId: tr.toContactId,
                                                                    initialAmount: tr.amount,
                                                                    editingSettlement: null,
                                                                })
                                                            }
                                                            style={styles.settleBtn}
                                                        >
                                                            <Wallet size={15} color={COLORS.textOnPrimary} />
                                                            <Text style={styles.settleBtnText}>{t("settlements.settleNowBtn")}</Text>
                                                        </Pressable>
                                                    </View>
                                                </AppCard>
                                            ))
                                        )}
                                    </FadeInSlide>

                                    {/* Partner Breakdown */}
                                    <FadeInSlide delay={150}>
                                        <Text style={[styles.sectionTitle, styles.sectionTitleSpaced]}>{t("settlements.partnersTitle")}</Text>
                                        {calcData.partners.map((partner) => {
                                            const isReceive = partner.remainingNet > 0.5;
                                            const isPay = partner.remainingNet < -0.5;
                                            const netBadgeBg = isReceive ? COLORS.successTint : isPay ? COLORS.dangerTint : COLORS.surfaceMuted;
                                            const netBadgeColor = isReceive ? COLORS.success : isPay ? COLORS.danger : COLORS.textSecondary;
                                            const netLabel = isReceive
                                                ? t("settlements.willReceive", { amount: formatRupees(partner.remainingNet) })
                                                : isPay
                                                  ? t("settlements.needToPay", { amount: formatRupees(Math.abs(partner.remainingNet)) })
                                                  : t("settlements.settledBalanced");

                                            return (
                                                <AppCard key={partner.contactId} style={styles.partnerCard}>
                                                    <View style={styles.partnerHeader}>
                                                        <View style={styles.partnerNameCol}>
                                                            <Text style={styles.partnerName}>{partner.contactName}</Text>
                                                            <View style={styles.partnerMetaRow}>
                                                                <View style={styles.rolePill}>
                                                                    <Text style={styles.rolePillText}>{getMemberRoleLabel(partner.memberType)}</Text>
                                                                </View>
                                                                <Text style={styles.shareSub}>
                                                                    {t("settlements.sharePctLine", {
                                                                        exp: partner.expenseSharePct,
                                                                        inc: partner.incomeSharePct,
                                                                    })}
                                                                </Text>
                                                            </View>
                                                        </View>
                                                        <View style={[styles.netPill, { backgroundColor: netBadgeBg }]}>
                                                            <Text style={[styles.netPillText, { color: netBadgeColor }]}>{netLabel}</Text>
                                                        </View>
                                                    </View>

                                                    <View style={styles.metricsGrid}>
                                                        <View style={styles.metricCell}>
                                                            <Text style={styles.metricLabel}>{t("settlements.paidOutOfPocket")}</Text>
                                                            <Text style={styles.metricVal}>{formatRupees(partner.paidExpenses)}</Text>
                                                        </View>
                                                        <View style={styles.metricCell}>
                                                            <Text style={styles.metricLabel}>{t("settlements.expectedExpenseShare")}</Text>
                                                            <Text style={styles.metricVal}>{formatRupees(partner.expectedExpenseShare)}</Text>
                                                        </View>
                                                        <View style={styles.metricCell}>
                                                            <Text style={styles.metricLabel}>{t("settlements.collectedIncome")}</Text>
                                                            <Text style={styles.metricVal}>{formatRupees(partner.receivedIncome)}</Text>
                                                        </View>
                                                        <View style={styles.metricCell}>
                                                            <Text style={styles.metricLabel}>{t("settlements.expectedIncomeShare")}</Text>
                                                            <Text style={styles.metricVal}>{formatRupees(partner.expectedIncomeShare)}</Text>
                                                        </View>
                                                    </View>

                                                    {partner.settledPaid > 0 || partner.settledReceived > 0 ? (
                                                        <Text style={styles.settledFootnote}>
                                                            {t("settlements.settledNetLine", {
                                                                paid: formatRupees(partner.settledPaid),
                                                                rec: formatRupees(partner.settledReceived),
                                                            })}
                                                        </Text>
                                                    ) : null}
                                                </AppCard>
                                            );
                                        })}
                                    </FadeInSlide>

                                    {/* Settlement History */}
                                    <FadeInSlide delay={180}>
                                        <Text style={[styles.sectionTitle, styles.sectionTitleSpaced]}>{t("settlements.historyTitle")}</Text>
                                        {isLoadingHistory ? (
                                            <ActivityIndicator size="small" color={COLORS.primary} style={styles.smallLoader} />
                                        ) : settlements.length === 0 ? (
                                            <AppCard style={styles.noHistoryCard}>
                                                <Text style={styles.noHistoryText}>{t("settlements.noHistoryYet")}</Text>
                                            </AppCard>
                                        ) : (
                                            settlements.map((item) => (
                                                <AppCard key={item.id} style={styles.historyCard}>
                                                    <View style={styles.historyTop}>
                                                        <View style={styles.historyPartiesWrap}>
                                                            <Text style={styles.historyParties}>
                                                                {item.fromContact?.name || "—"} → {item.toContact?.name || "—"}
                                                            </Text>
                                                            <View style={styles.historyMetaRow}>
                                                                <Text style={styles.historyDate}>{formatDisplayDate(item.settledOn)}</Text>
                                                                <View style={styles.modeChip}>
                                                                    <Text style={styles.modeChipText}>{t(`expenses.paymentModes.${item.paymentMode}`)}</Text>
                                                                </View>
                                                                {item.crop?.cropName ? <Text style={styles.cropTag}>{item.crop.cropName}</Text> : null}
                                                            </View>
                                                        </View>
                                                        <Text style={styles.historyAmount}>{formatRupees(Number(item.amount))}</Text>
                                                    </View>
                                                    {item.notes ? <Text style={styles.historyNotes}>{item.notes}</Text> : null}
                                                    <View style={styles.historyActions}>
                                                        <Pressable onPress={() => setSettlementModal({ editingSettlement: item })} style={styles.iconActionBtn} hitSlop={8}>
                                                            <Pencil size={15} color={COLORS.primary} />
                                                            <Text style={styles.iconActionEditText}>{t("actions.edit")}</Text>
                                                        </Pressable>
                                                        <Pressable onPress={() => handleDeleteSettlement(item)} style={styles.iconActionBtn} hitSlop={8}>
                                                            <Trash2 size={15} color={COLORS.danger} />
                                                            <Text style={styles.iconActionDeleteText}>{t("actions.delete")}</Text>
                                                        </Pressable>
                                                    </View>
                                                </AppCard>
                                            ))
                                        )}
                                    </FadeInSlide>
                                </>
                            ) : null}
                        </>
                    ) : isLoadingMetas || isLoadingExpenses ? (
                        <View style={styles.sectionLoader}>
                            <ActivityIndicator size="large" color={COLORS.primary} />
                        </View>
                    ) : leaseMetas.length === 0 ? (
                        <AppCard style={styles.emptyCard}>
                            <View style={styles.emptyIconCircle}>
                                <Handshake size={28} color={COLORS.primary} />
                            </View>
                            <Text style={styles.emptyTitle}>{t("settlements.noLeaseTitle")}</Text>
                            <Text style={styles.emptySub}>{t("settlements.noLeaseSubtitle")}</Text>
                            <AppButton title={t("settlements.openFarmDetailBtn")} onPress={openFarmDetail} style={styles.emptyBtn} />
                        </AppCard>
                    ) : (
                        <>
                            <Text style={styles.sectionTitle}>{t("settlements.leaseSectionTitle")}</Text>
                            {leaseMetas.map((lease) => {
                                const contact = lease.contactId ? contactById.get(lease.contactId) : undefined;
                                const isTenantReceivable = lease.memberType === META_MEMBER_TYPE.TENANT;
                                const yearlyRent = Number(lease.leaseDetails?.yearlyRent || 0);
                                const installmentsCount = Number(lease.leaseDetails?.installmentsCount || 1);
                                const matchedExpense = leaseExpenses.find((e) => e.refId === lease.id) || leaseExpenses[0];

                                return (
                                    <FadeInSlide key={lease.id} delay={90}>
                                        <AppCard style={styles.leaseCard}>
                                            <View style={styles.leaseHeader}>
                                                <View style={styles.leasePersonCol}>
                                                    <Text style={styles.leasePersonName}>{contact?.name || getMemberRoleLabel(lease.memberType)}</Text>
                                                    <Text style={styles.leaseRoleSub}>{isTenantReceivable ? t("settlements.leaseReceivableRole") : t("settlements.leasePayableRole")}</Text>
                                                    {contact?.phone ? (
                                                        <View style={styles.phoneRow}>
                                                            <Phone size={12} color={COLORS.textMuted} />
                                                            <Text style={styles.phoneText}>{contact.phone}</Text>
                                                        </View>
                                                    ) : null}
                                                </View>
                                                <View style={styles.leaseAmountCol}>
                                                    <Text style={styles.leaseAmountLabel}>{t("settlements.yearlyRentLabel")}</Text>
                                                    <Text style={[styles.leaseAmountValue, isTenantReceivable ? styles.summaryValIncome : styles.summaryValExpense]}>{formatRupees(yearlyRent)}</Text>
                                                    <Text style={styles.installmentText}>{t("settlements.installmentsLabel", { count: installmentsCount })}</Text>
                                                </View>
                                            </View>

                                            {lease.leaseDetails?.notes ? <Text style={styles.leaseNotes}>{lease.leaseDetails.notes}</Text> : null}

                                            {isTenantReceivable ? (
                                                <AppButton
                                                    title={t("settlements.recordTenantRentBtn")}
                                                    onPress={() =>
                                                        router.push({
                                                            pathname: ROUTES.FARMING_INCOME_FORM,
                                                            params: {
                                                                defaultFarmId: selectedFarmId,
                                                                defaultCategory: INCOME_CATEGORY.RENT_OUT,
                                                            },
                                                        })
                                                    }
                                                    style={styles.leaseActionBtn}
                                                />
                                            ) : (
                                                <View style={styles.leaseSyncSection}>
                                                    <AppButton
                                                        title={matchedExpense ? t("settlements.resyncLeaseBtn") : t("settlements.syncLeaseBtn")}
                                                        variant={matchedExpense ? "outline" : "primary"}
                                                        loading={syncLeaseMutation.isPending}
                                                        onPress={() => syncLeaseMutation.mutate()}
                                                        icon={<RefreshCw size={15} color={matchedExpense ? COLORS.primary : COLORS.textOnPrimary} />}
                                                    />

                                                    {matchedExpense ? (
                                                        <Pressable
                                                            onPress={() =>
                                                                router.push({
                                                                    pathname: ROUTES.FARMING_EXPENSE_DETAIL,
                                                                    params: { id: matchedExpense.id },
                                                                })
                                                            }
                                                            style={styles.syncedBillCard}
                                                        >
                                                            <View style={styles.syncedBillTop}>
                                                                <View style={styles.syncedBillTitleRow}>
                                                                    <Text style={styles.syncedBillTitle}>{t("settlements.syncedExpenseTitle")}</Text>
                                                                    <ChevronRight size={16} color={COLORS.textMuted} />
                                                                </View>
                                                                <View style={[styles.statusPill, { backgroundColor: PAYMENT_STATUS_COLORS[matchedExpense.paymentStatus].bg }]}>
                                                                    <Text style={[styles.statusPillText, { color: PAYMENT_STATUS_COLORS[matchedExpense.paymentStatus].text }]}>
                                                                        {t(`expenses.statuses.${matchedExpense.paymentStatus}`)}
                                                                    </Text>
                                                                </View>
                                                            </View>

                                                            <View style={styles.syncedBillStats}>
                                                                <View style={styles.billStatCol}>
                                                                    <Text style={styles.billStatLabel}>{t("expenses.totalLabel")}</Text>
                                                                    <Text style={styles.billStatVal}>{formatRupees(Number(matchedExpense.totalAmount))}</Text>
                                                                </View>
                                                                <View style={styles.billStatCol}>
                                                                    <Text style={styles.billStatLabel}>{t("expenses.paidLabel")}</Text>
                                                                    <Text style={[styles.billStatVal, { color: COLORS.success }]}>{formatRupees(Number(matchedExpense.paidAmount))}</Text>
                                                                </View>
                                                                <View style={styles.billStatCol}>
                                                                    <Text style={styles.billStatLabel}>{t("expenses.pendingLabel")}</Text>
                                                                    <Text style={[styles.billStatVal, { color: COLORS.danger }]}>{formatRupees(Number(matchedExpense.pendingAmount))}</Text>
                                                                </View>
                                                            </View>

                                                            {Number(matchedExpense.pendingAmount) > 0 ? (
                                                                <Pressable
                                                                    onPress={(e) => {
                                                                        e.stopPropagation();
                                                                        setActiveLeasePayment(matchedExpense);
                                                                    }}
                                                                    style={styles.payLeaseBtn}
                                                                >
                                                                    <Wallet size={15} color={COLORS.textOnPrimary} />
                                                                    <Text style={styles.payLeaseBtnText}>{t("expenses.payNowBtn")}</Text>
                                                                </Pressable>
                                                            ) : null}
                                                        </Pressable>
                                                    ) : (
                                                        <Text style={styles.leaseNotSyncedHint}>{t("settlements.leaseNotSyncedHint")}</Text>
                                                    )}
                                                </View>
                                            )}
                                        </AppCard>
                                    </FadeInSlide>
                                );
                            })}
                        </>
                    )}
                </ScrollView>
            )}

            {/* Farm Picker Modal */}
            <Modal visible={farmModalOpen} transparent animationType="slide" onRequestClose={() => setFarmModalOpen(false)}>
                <View style={styles.modalBackdrop}>
                    <Pressable style={styles.modalOverlayDismiss} onPress={() => setFarmModalOpen(false)} />
                    <View style={[styles.modalSheet, { paddingBottom: Math.max(insets.bottom, SPACING.lg) }]}>
                        <View style={styles.dragHandle} />
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>{t("khetiHub.selectFarm")}</Text>
                            <Pressable onPress={() => setFarmModalOpen(false)} hitSlop={10}>
                                <X size={20} color={COLORS.textPrimary} />
                            </Pressable>
                        </View>
                        <FlatList
                            data={farms}
                            keyExtractor={(item) => item.id}
                            renderItem={({ item }) => {
                                const isSelected = item.id === selectedFarmId;
                                return (
                                    <Pressable onPress={() => handleSelectFarm(item.id)} style={[styles.farmOptionRow, isSelected && styles.farmOptionRowActive]}>
                                        <View style={styles.farmOptionTextCol}>
                                            <Text style={[styles.farmOptionTitle, isSelected && styles.farmOptionTitleActive]}>{item.name}</Text>
                                            <Text style={styles.farmOptionSub}>
                                                {t(`farms.landTypes.${item.landType}`)}
                                                {item.village ? ` • ${item.village}` : ""}
                                            </Text>
                                        </View>
                                        {isSelected ? <Check size={18} color={COLORS.primary} /> : null}
                                    </Pressable>
                                );
                            }}
                        />
                    </View>
                </View>
            </Modal>

            {/* Partner Settlement Record / Edit Modal */}
            {activeFarmYear?.id && selectedFarmId ? (
                <SettlementModal
                    visible={Boolean(settlementModal)}
                    onClose={() => setSettlementModal(null)}
                    farmYearId={activeFarmYear.id}
                    farmId={selectedFarmId}
                    cropId={activeCropFilter}
                    partnerOptions={partnerOptions}
                    initialFromContactId={settlementModal?.initialFromContactId}
                    initialToContactId={settlementModal?.initialToContactId}
                    initialAmount={settlementModal?.initialAmount}
                    editingSettlement={settlementModal?.editingSettlement}
                />
            ) : null}

            {/* Lease Rent Payment Modal */}
            {activeLeasePayment ? (
                <PaymentModal
                    visible={Boolean(activeLeasePayment)}
                    onClose={() => setActiveLeasePayment(null)}
                    targetType={PAYMENT_TARGET_TYPE.EXPENSE}
                    direction={PAYMENT_DIRECTION.OUT}
                    targetId={activeLeasePayment.id}
                    title={activeLeasePayment.itemName}
                    maxAmount={Number(activeLeasePayment.pendingAmount)}
                    farmYearId={activeLeasePayment.farmYearId}
                    farmId={activeLeasePayment.farmId}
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
        paddingVertical: SPACING.sm,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.border,
        backgroundColor: COLORS.surface,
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
    headerTitleWrap: {
        flex: 1,
    },
    headerTitle: {
        fontSize: FONT_SIZES.lg,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    centerBox: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
    },
    emptyWrap: {
        flex: 1,
        padding: SPACING.md,
        justifyContent: "center",
    },
    scrollContent: {
        padding: SPACING.md,
        paddingBottom: SPACING.xxl,
        gap: SPACING.md,
    },
    farmPickerBar: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.lg,
        borderWidth: 1,
        borderColor: COLORS.border,
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.sm,
        gap: SPACING.sm,
    },
    farmPickerLeft: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
    },
    farmPickerTextCol: {
        flex: 1,
    },
    farmPickerLabel: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textMuted,
    },
    farmPickerValue: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    farmPickerRight: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.xs,
    },
    landBadge: {
        paddingHorizontal: SPACING.sm,
        paddingVertical: 3,
        borderRadius: RADIUS.pill,
    },
    landBadgeText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "600",
    },
    tabRow: {
        flexDirection: "row",
        gap: SPACING.sm,
    },
    tabPill: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: SPACING.xs,
        minHeight: TOUCH_TARGET.smallHeight,
        borderRadius: RADIUS.md,
        borderWidth: 1,
    },
    tabPillActive: {
        backgroundColor: COLORS.primary,
        borderColor: COLORS.primary,
    },
    tabPillIdle: {
        backgroundColor: COLORS.surface,
        borderColor: COLORS.border,
    },
    tabText: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
    },
    tabTextActive: {
        color: COLORS.textOnPrimary,
    },
    tabTextIdle: {
        color: COLORS.textSecondary,
    },
    cropFilterRow: {
        gap: SPACING.xs,
        paddingVertical: 2,
    },
    cropChip: {
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.xs + 2,
        borderRadius: RADIUS.pill,
        borderWidth: 1,
    },
    cropChipActive: {
        backgroundColor: COLORS.primaryTint,
        borderColor: COLORS.primary,
    },
    cropChipIdle: {
        backgroundColor: COLORS.surface,
        borderColor: COLORS.border,
    },
    cropChipText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "600",
    },
    cropChipTextActive: {
        color: COLORS.primary,
    },
    cropChipTextIdle: {
        color: COLORS.textSecondary,
    },
    sectionLoader: {
        paddingVertical: SPACING.xxl,
        alignItems: "center",
    },
    smallLoader: {
        marginVertical: SPACING.md,
    },
    emptyCard: {
        alignItems: "center",
        paddingVertical: SPACING.xl,
        paddingHorizontal: SPACING.lg,
        gap: SPACING.sm,
    },
    emptyIconCircle: {
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: COLORS.primaryTint,
        justifyContent: "center",
        alignItems: "center",
        marginBottom: SPACING.xs,
    },
    emptyTitle: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.textPrimary,
        textAlign: "center",
    },
    emptySub: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.textSecondary,
        textAlign: "center",
        lineHeight: 20,
    },
    errorText: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.danger,
        textAlign: "center",
    },
    emptyBtn: {
        marginTop: SPACING.xs,
        minWidth: 180,
    },
    summaryCard: {
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: SPACING.md,
    },
    summaryCol: {
        flex: 1,
        alignItems: "center",
        gap: 4,
    },
    summaryDivider: {
        width: 1,
        height: 32,
        backgroundColor: COLORS.border,
    },
    summaryLabel: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textMuted,
        textAlign: "center",
    },
    summaryValExpense: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.danger,
    },
    summaryValIncome: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.success,
    },
    summaryValPrimary: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.primary,
    },
    sectionHeaderRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: SPACING.xs,
    },
    sectionTitle: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    sectionTitleSpaced: {
        marginBottom: SPACING.xs,
    },
    inlineActionBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: COLORS.primaryTint,
        paddingHorizontal: SPACING.sm,
        paddingVertical: 6,
        borderRadius: RADIUS.pill,
    },
    inlineActionText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.primary,
    },
    balancedCard: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
        backgroundColor: COLORS.successTint,
        borderColor: COLORS.success,
    },
    balancedText: {
        flex: 1,
        fontSize: FONT_SIZES.sm,
        fontWeight: "600",
        color: COLORS.success,
    },
    transferCard: {
        marginBottom: SPACING.sm,
        gap: SPACING.sm,
    },
    transferTop: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: SPACING.sm,
    },
    transferParties: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.xs,
    },
    transferName: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.textPrimary,
        flexShrink: 1,
    },
    transferAmount: {
        fontSize: FONT_SIZES.lg,
        fontWeight: "700",
        color: COLORS.primary,
    },
    transferFooter: {
        flexDirection: "row",
        justifyContent: "flex-end",
    },
    settleBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        backgroundColor: COLORS.primary,
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.xs + 2,
        borderRadius: RADIUS.pill,
    },
    settleBtnText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.textOnPrimary,
    },
    partnerCard: {
        marginBottom: SPACING.sm,
        gap: SPACING.sm,
    },
    partnerHeader: {
        flexDirection: "row",
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: SPACING.sm,
    },
    partnerNameCol: {
        flex: 1,
        gap: 4,
    },
    partnerName: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    partnerMetaRow: {
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: SPACING.xs,
    },
    rolePill: {
        backgroundColor: COLORS.surfaceMuted,
        paddingHorizontal: SPACING.xs + 2,
        paddingVertical: 2,
        borderRadius: RADIUS.sm,
    },
    rolePillText: {
        fontSize: 11,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    shareSub: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textMuted,
    },
    netPill: {
        paddingHorizontal: SPACING.sm,
        paddingVertical: 4,
        borderRadius: RADIUS.pill,
    },
    netPillText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
    },
    metricsGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        backgroundColor: COLORS.surfaceMuted,
        borderRadius: RADIUS.md,
        padding: SPACING.sm,
        rowGap: SPACING.sm,
    },
    metricCell: {
        width: "50%",
        gap: 2,
    },
    metricLabel: {
        fontSize: 11,
        color: COLORS.textMuted,
    },
    metricVal: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    settledFootnote: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.primary,
        fontWeight: "600",
    },
    noHistoryCard: {
        alignItems: "center",
        paddingVertical: SPACING.md,
    },
    noHistoryText: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.textMuted,
    },
    historyCard: {
        marginBottom: SPACING.sm,
        gap: SPACING.xs,
    },
    historyTop: {
        flexDirection: "row",
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: SPACING.sm,
    },
    historyPartiesWrap: {
        flex: 1,
        gap: 4,
    },
    historyParties: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    historyMetaRow: {
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: SPACING.xs,
    },
    historyDate: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textMuted,
    },
    modeChip: {
        backgroundColor: COLORS.surfaceMuted,
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: RADIUS.sm,
    },
    modeChipText: {
        fontSize: 11,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    cropTag: {
        fontSize: 11,
        color: COLORS.primary,
        fontWeight: "600",
    },
    historyAmount: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.primary,
    },
    historyNotes: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
    },
    historyActions: {
        flexDirection: "row",
        justifyContent: "flex-end",
        gap: SPACING.md,
        borderTopWidth: 1,
        borderTopColor: COLORS.surfaceMuted,
        paddingTop: SPACING.xs,
        marginTop: 2,
    },
    iconActionBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        paddingVertical: 2,
    },
    iconActionEditText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "600",
        color: COLORS.primary,
    },
    iconActionDeleteText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "600",
        color: COLORS.danger,
    },
    leaseCard: {
        gap: SPACING.md,
        marginBottom: SPACING.sm,
    },
    leaseHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "flex-start",
        gap: SPACING.sm,
    },
    leasePersonCol: {
        flex: 1,
        gap: 3,
    },
    leasePersonName: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    leaseRoleSub: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
    },
    phoneRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        marginTop: 2,
    },
    phoneText: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textMuted,
    },
    leaseAmountCol: {
        alignItems: "flex-end",
        gap: 2,
    },
    leaseAmountLabel: {
        fontSize: 11,
        color: COLORS.textMuted,
    },
    leaseAmountValue: {
        fontSize: FONT_SIZES.lg,
        fontWeight: "700",
    },
    installmentText: {
        fontSize: 11,
        color: COLORS.textSecondary,
    },
    leaseNotes: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        backgroundColor: COLORS.surfaceMuted,
        padding: SPACING.sm,
        borderRadius: RADIUS.md,
    },
    leaseActionBtn: {
        marginTop: SPACING.xs,
    },
    leaseSyncSection: {
        gap: SPACING.sm,
    },
    syncedBillCard: {
        backgroundColor: COLORS.surfaceMuted,
        borderRadius: RADIUS.md,
        borderWidth: 1,
        borderColor: COLORS.border,
        padding: SPACING.sm,
        gap: SPACING.sm,
    },
    syncedBillTop: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: SPACING.sm,
    },
    syncedBillTitleRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        flex: 1,
    },
    syncedBillTitle: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    statusPill: {
        paddingHorizontal: SPACING.sm,
        paddingVertical: 3,
        borderRadius: RADIUS.pill,
    },
    statusPillText: {
        fontSize: 11,
        fontWeight: "700",
    },
    syncedBillStats: {
        flexDirection: "row",
        justifyContent: "space-between",
        gap: SPACING.xs,
    },
    billStatCol: {
        flex: 1,
        gap: 2,
    },
    billStatLabel: {
        fontSize: 11,
        color: COLORS.textMuted,
    },
    billStatVal: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    payLeaseBtn: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        backgroundColor: COLORS.primary,
        paddingVertical: SPACING.sm,
        borderRadius: RADIUS.md,
    },
    payLeaseBtnText: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textOnPrimary,
    },
    leaseNotSyncedHint: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        lineHeight: 18,
    },
    modalBackdrop: {
        flex: 1,
        justifyContent: "flex-end",
        backgroundColor: "rgba(0,0,0,0.4)",
    },
    modalOverlayDismiss: {
        flex: 1,
    },
    modalSheet: {
        backgroundColor: COLORS.surface,
        borderTopLeftRadius: RADIUS.xl,
        borderTopRightRadius: RADIUS.xl,
        paddingHorizontal: SPACING.lg,
        paddingTop: SPACING.sm,
        paddingBottom: SPACING.xxl,
        maxHeight: "65%",
    },
    dragHandle: {
        width: 40,
        height: 4,
        borderRadius: 2,
        backgroundColor: COLORS.border,
        alignSelf: "center",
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
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    farmOptionRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingVertical: SPACING.md,
        paddingHorizontal: SPACING.sm,
        borderRadius: RADIUS.md,
    },
    farmOptionRowActive: {
        backgroundColor: COLORS.primaryTint,
    },
    farmOptionTextCol: {
        flex: 1,
        gap: 2,
    },
    farmOptionTitle: {
        fontSize: FONT_SIZES.md,
        fontWeight: "600",
        color: COLORS.textPrimary,
    },
    farmOptionTitleActive: {
        color: COLORS.primary,
        fontWeight: "700",
    },
    farmOptionSub: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
    },
});
