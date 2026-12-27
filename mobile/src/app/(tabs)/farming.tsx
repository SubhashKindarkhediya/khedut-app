import AsyncStorage from "@react-native-async-storage/async-storage";
import { useMutation, useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { ArrowDownLeft, ArrowRight, ArrowUpRight, Calendar, Check, ChevronDown, ChevronRight, Clock, Handshake, HardHat, LandPlot, Plus, Sprout, Users, X } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { AppButton, AppCard, FadeInSlide, FarmYearSwitcher, ScalePressable, ScreenWrapper, ViewingOldYearBanner } from "@/components/ui";
import { COLORS, COMMON_STATUS, CROP_STATUS, FONT_SIZES, LAND_TYPE, META_APPROVAL_STATUS, RADIUS, ROUTES, SEASON_TYPE, SPACING, TOUCH_TARGET } from "@/constants";
import { CropCard } from "@/modules/farming/CropCard";
import { YearCarryForwardCard } from "@/modules/farming/YearCarryForwardCard";
import { contactService, cropService, farmService, farmYearService, reportService, userFarmMetaService } from "@/services";
import { showErrorToast, useAppStore } from "@/store";
import { extractApiErrorMessage, formatRupees, getOpenFarmsForYear, getPreviousFarmYear, getSuggestedFarmYear, parseFarmYearStartYear } from "@/utils";

const SEASON_FILTERS: Array<"ALL" | SEASON_TYPE> = ["ALL", SEASON_TYPE.KHARIF, SEASON_TYPE.RABI, SEASON_TYPE.SUMMER, SEASON_TYPE.YEARLONG];

const LAND_BADGE_COLORS: Record<LAND_TYPE, { bg: string; text: string }> = {
    [LAND_TYPE.OWN]: { bg: COLORS.successTint, text: COLORS.success },
    [LAND_TYPE.LEASED]: { bg: COLORS.warningTint, text: COLORS.warning },
    [LAND_TYPE.SHARECROP]: { bg: COLORS.mintGreenTint, text: COLORS.mintGreen },
};

export default function FarmingScreen() {
    const { t } = useTranslation();
    const farmYears = useAppStore((state) => state.farmYears);
    const activeFarmYear = useAppStore((state) => state.activeFarmYear);
    const setActiveFarmYear = useAppStore((state) => state.setActiveFarmYear);
    const loadFarmYears = useAppStore((state) => state.loadFarmYears);

    const [selectedFarmId, setSelectedFarmId] = useState<string>("ALL");
    const [draftFarmId, setDraftFarmId] = useState<string>("ALL");
    const [selectedSeason, setSelectedSeason] = useState<"ALL" | SEASON_TYPE>("ALL");
    const [farmModalVisible, setFarmModalVisible] = useState(false);
    const [skipOnboarding, setSkipOnboarding] = useState(false);
    const [newYearBannerDismissed, setNewYearBannerDismissed] = useState(false);
    const [carryForwardDoneLoaded, setCarryForwardDoneLoaded] = useState(false);
    const [carryForwardDismissed, setCarryForwardDismissed] = useState(false);

    const {
        data: farms = [],
        isLoading: isLoadingFarms,
        refetch: refetchFarms,
        isRefetching: isRefetchingFarms,
    } = useQuery({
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

    const { data: contacts = [], refetch: refetchContacts } = useQuery({
        queryKey: ["contacts"],
        queryFn: () => contactService.getAll(),
    });

    const openFarms = useMemo(() => getOpenFarmsForYear(farms, activeFarmYear?.id), [farms, activeFarmYear?.id]);
    const previousFarmYear = useMemo(() => getPreviousFarmYear(farmYears, activeFarmYear), [farmYears, activeFarmYear]);

    useEffect(() => {
        if (!activeFarmYear?.id) {
            return;
        }
        let mounted = true;
        setCarryForwardDoneLoaded(false);
        void AsyncStorage.getItem(`khedut_carry_forward_done_${activeFarmYear.id}`)
            .then((val) => {
                if (mounted) {
                    setCarryForwardDismissed(val === "1");
                    setCarryForwardDoneLoaded(true);
                }
            })
            .catch(() => {
                if (mounted) {
                    setCarryForwardDismissed(false);
                    setCarryForwardDoneLoaded(true);
                }
            });
        return () => {
            mounted = false;
        };
    }, [activeFarmYear?.id]);

    const { data: targetYearMetas = [], isLoading: isLoadingTargetMetas } = useQuery({
        queryKey: ["userFarmMetas", "yearAll", activeFarmYear?.id],
        queryFn: () => userFarmMetaService.getAll({ farmYearId: activeFarmYear?.id, status: META_APPROVAL_STATUS.ACCEPTED }),
        enabled: Boolean(activeFarmYear?.id && previousFarmYear),
    });

    const { data: prevYearMetas = [], isLoading: isLoadingPrevMetas } = useQuery({
        queryKey: ["userFarmMetas", "yearAll", previousFarmYear?.id],
        queryFn: () => userFarmMetaService.getAll({ farmYearId: previousFarmYear?.id, status: META_APPROVAL_STATUS.ACCEPTED }),
        enabled: Boolean(previousFarmYear?.id && activeFarmYear?.id),
    });

    const activeFarmFilter = selectedFarmId !== "ALL" && openFarms.some((f) => f.id === selectedFarmId) ? selectedFarmId : undefined;
    const activeSeasonFilter = selectedSeason !== "ALL" ? selectedSeason : undefined;

    const {
        data: dashboard,
        isLoading: isLoadingDashboard,
        refetch: refetchDashboard,
        isRefetching: isRefetchingDashboard,
    } = useQuery({
        queryKey: ["dashboard", activeFarmYear?.id, activeFarmFilter ?? "ALL", activeSeasonFilter ?? "ALL"],
        queryFn: () =>
            reportService.getDashboard({
                farmYearId: activeFarmYear?.id,
                ...(activeFarmFilter ? { farmId: activeFarmFilter } : {}),
                ...(activeSeasonFilter ? { seasonType: activeSeasonFilter } : {}),
            }),
        enabled: Boolean(activeFarmYear?.id) && farms.length > 0,
    });

    const farmNameById = useMemo(() => {
        const map = new Map<string, string>();
        for (const farm of farms) {
            map.set(farm.id, farm.name);
        }
        return map;
    }, [farms]);

    const externalContactsCount = useMemo(() => contacts.filter((c) => !c.isSelf && c.status !== COMMON_STATUS.INACTIVE).length, [contacts]);

    const farmsAreaDetail = useMemo(() => {
        if (openFarms.length === 0) {
            return t("khetiHub.masterFarmsZero");
        }
        const totalArea = openFarms.reduce((sum, farm) => sum + Number(farm.areaValue || 0), 0);
        const firstUnit = openFarms[0]?.areaUnit;
        const allSameUnit = openFarms.every((f) => f.areaUnit === firstUnit);
        const cleanArea = Number(totalArea.toFixed(2));
        if (allSameUnit && firstUnit) {
            return `${cleanArea} ${t(`farms.areaUnits.${firstUnit}`)}`;
        }
        return t("farms.totalFarmsCount", { count: openFarms.length });
    }, [openFarms, t]);

    const allFarmsModalSubtitle = useMemo(() => {
        if (openFarms.length === 0) {
            return t("farms.totalFarmsCount", { count: 0 });
        }
        const countLabel = t("farms.totalFarmsCount", { count: openFarms.length });
        const totalArea = openFarms.reduce((sum, farm) => sum + Number(farm.areaValue || 0), 0);
        const firstUnit = openFarms[0]?.areaUnit;
        const allSameUnit = openFarms.every((f) => f.areaUnit === firstUnit);
        if (allSameUnit && firstUnit) {
            const cleanArea = Number(totalArea.toFixed(2));
            return `${countLabel} • ${cleanArea} ${t(`farms.areaUnits.${firstUnit}`)}`;
        }
        return countLabel;
    }, [openFarms, t]);

    const activeCropsCount = useMemo(() => crops.filter((crop) => crop.status === CROP_STATUS.ACTIVE).length, [crops]);

    const filteredPreviewCrops = useMemo(() => {
        const matching = crops.filter((crop) => {
            if (activeFarmFilter && crop.farmId !== activeFarmFilter) {
                return false;
            }
            if (activeSeasonFilter) {
                const cropSeasons = crop.seasons && crop.seasons.length > 0 ? crop.seasons : [crop.seasonType];
                if (!cropSeasons.includes(activeSeasonFilter)) {
                    return false;
                }
            }
            return true;
        });
        const activeOnly = matching.filter((c) => c.status === CROP_STATUS.ACTIVE);
        return (activeOnly.length > 0 ? activeOnly : matching).slice(0, 3);
    }, [crops, activeFarmFilter, activeSeasonFilter]);

    const selectedFarmLabel = activeFarmFilter ? farmNameById.get(activeFarmFilter) || t("khetiHub.allFarms") : t("khetiHub.allFarms");
    const activeSeasonLabel = t(`crops.seasons.${selectedSeason}`);

    const showOnboarding = !isLoadingFarms && !isLoadingCrops && (openFarms.length === 0 || (crops.length === 0 && !skipOnboarding));

    const showCarryForwardCard =
        carryForwardDoneLoaded &&
        !carryForwardDismissed &&
        Boolean(previousFarmYear && activeFarmYear) &&
        !isLoadingTargetMetas &&
        !isLoadingPrevMetas &&
        farms.length > 0 &&
        targetYearMetas.length === 0 &&
        (prevYearMetas.length > 0 || farms.some((f) => f.landType !== LAND_TYPE.OWN));

    const markCarryForwardDone = async () => {
        if (activeFarmYear?.id) {
            await AsyncStorage.setItem(`khedut_carry_forward_done_${activeFarmYear.id}`, "1").catch(() => undefined);
        }
        setCarryForwardDismissed(true);
    };

    const totals = dashboard?.totals ?? {
        totalExpenses: 0,
        totalPaidExpenses: 0,
        totalPendingPay: 0,
        totalIncome: 0,
        totalReceivedIncome: 0,
        totalPendingReceive: 0,
        netProfit: 0,
        cashSurplus: 0,
    };

    const counts = dashboard?.counts ?? {
        farmsCount: farms.length,
        cropsCount: crops.length,
        expensesCount: 0,
        incomesCount: 0,
    };

    const hasIncome = totals.totalIncome > 0;
    const hasExpense = totals.totalExpenses > 0;
    const expenseOfIncomeRaw = hasIncome ? (totals.totalExpenses / totals.totalIncome) * 100 : hasExpense ? 100 : 0;
    const expenseOfIncomeRounded = Math.round(expenseOfIncomeRaw);
    const expenseFillPct = Math.min(100, Math.max(0, expenseOfIncomeRaw));
    const isProfit = totals.netProfit >= 0;

    const handleRefreshAll = () => {
        void refetchFarms();
        void refetchCrops();
        void refetchContacts();
        if (farms.length > 0 && activeFarmYear?.id) {
            void refetchDashboard();
        }
    };

    const openFarmPicker = () => {
        setDraftFarmId(selectedFarmId);
        setFarmModalVisible(true);
    };

    const applyFarmFilter = () => {
        setSelectedFarmId(draftFarmId);
        setFarmModalVisible(false);
    };

    const handleOnboardingPrimaryCta = () => {
        if (openFarms.length === 0) {
            router.push(ROUTES.FARMING_FARM_FORM);
            return;
        }
        router.push(ROUTES.FARMING_CROP_FORM);
    };

    const suggestedCurrentYear = getSuggestedFarmYear();
    const currentServerYear = farmYears.find((y) => y.isCurrent);
    const suggestedStartYear = parseFarmYearStartYear(suggestedCurrentYear.label);
    const currentServerStartYear = currentServerYear ? parseFarmYearStartYear(currentServerYear.label, currentServerYear.startDate) : null;
    const showNewYearPrompt = !newYearBannerDismissed && Boolean(currentServerYear && suggestedStartYear && currentServerStartYear && suggestedStartYear > currentServerStartYear);

    const activateSuggestedYearMutation = useMutation({
        mutationFn: async () => {
            const existing = farmYears.find((y) => y.label.trim() === suggestedCurrentYear.label);
            const activated = existing
                ? await farmYearService.setCurrent(existing.id)
                : await farmYearService.create({
                      label: suggestedCurrentYear.label,
                      startDate: suggestedCurrentYear.startDate,
                      isCurrent: true,
                  });
            await loadFarmYears();
            if (activated) {
                await setActiveFarmYear(activated);
            }
        },
        onSuccess: () => {
            setNewYearBannerDismissed(true);
        },
        onError: (err) => {
            showErrorToast(extractApiErrorMessage(err));
        },
    });

    const isInitialLoading = isLoadingFarms || (Boolean(activeFarmYear?.id) && isLoadingCrops && farms.length === 0);
    const isRefreshing = isRefetchingFarms || isRefetchingCrops || isRefetchingDashboard;

    return (
        <ScreenWrapper padded={false}>
            <View style={styles.header}>
                <Text style={styles.title}>{t("farms.title")}</Text>
                <FarmYearSwitcher />
            </View>

            {isInitialLoading ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={COLORS.primary} />
                </View>
            ) : (
                <ScrollView
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                    refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefreshAll} tintColor={COLORS.primary} />}
                >
                    <ViewingOldYearBanner />
                    {showNewYearPrompt ? (
                        <View style={styles.newYearBanner}>
                            <View style={styles.newYearBannerTop}>
                                <View style={styles.newYearBannerIcon}>
                                    <Calendar size={18} color={COLORS.primary} />
                                </View>
                                <View style={styles.newYearBannerTextCol}>
                                    <Text style={styles.newYearBannerTitle}>{t("farmYear.newYearMayPromptTitle", { label: suggestedCurrentYear.label })}</Text>
                                    <Text style={styles.newYearBannerSub}>{t("farmYear.newYearMayPromptSub")}</Text>
                                </View>
                            </View>
                            <View style={styles.newYearBannerActions}>
                                <Pressable onPress={() => setNewYearBannerDismissed(true)} style={styles.newYearLaterBtn} disabled={activateSuggestedYearMutation.isPending}>
                                    <Text style={styles.newYearLaterText}>{t("farmYear.laterBtn")}</Text>
                                </Pressable>
                                <Pressable onPress={() => activateSuggestedYearMutation.mutate()} style={styles.newYearActivateBtn} disabled={activateSuggestedYearMutation.isPending}>
                                    {activateSuggestedYearMutation.isPending ? (
                                        <ActivityIndicator size="small" color={COLORS.textOnPrimary} />
                                    ) : (
                                        <Text style={styles.newYearActivateText}>{t("farmYear.activateNowBtn")}</Text>
                                    )}
                                </Pressable>
                            </View>
                        </View>
                    ) : null}

                    {showCarryForwardCard && activeFarmYear && previousFarmYear ? (
                        <YearCarryForwardCard
                            targetYear={activeFarmYear}
                            previousYear={previousFarmYear}
                            farms={farms}
                            previousYearMetas={prevYearMetas}
                            contacts={contacts}
                            onCompleted={markCarryForwardDone}
                            onSkip={markCarryForwardDone}
                        />
                    ) : null}

                    {showOnboarding ? (
                        <FadeInSlide offsetY={12}>
                            <AppCard style={styles.onboardingCard}>
                                <Text style={styles.onboardingTitle}>{t("khetiHub.onboardingTitle")}</Text>
                                <Text style={styles.onboardingSubtitle}>{t("khetiHub.onboardingSubtitle")}</Text>

                                <Pressable onPress={() => router.push(farms.length > 0 ? ROUTES.FARMING_FARMS : ROUTES.FARMING_FARM_FORM)} style={styles.stepRow}>
                                    <View style={[styles.stepBadge, farms.length > 0 ? styles.stepBadgeDone : styles.stepBadgeActive]}>
                                        {farms.length > 0 ? <Check size={16} color={COLORS.textOnPrimary} /> : <Text style={styles.stepNumberActive}>1</Text>}
                                    </View>
                                    <View style={styles.stepTextCol}>
                                        <Text style={styles.stepTitle}>{t("khetiHub.step1Title")}</Text>
                                        <Text style={styles.stepDesc}>{farms.length > 0 ? t("khetiHub.step1Done", { count: farms.length }) : t("khetiHub.step1Desc")}</Text>
                                    </View>
                                    <ChevronRight size={18} color={COLORS.textMuted} />
                                </Pressable>

                                <Pressable onPress={() => router.push(farms.length > 0 ? ROUTES.FARMING_CROP_FORM : ROUTES.FARMING_FARM_FORM)} style={styles.stepRow}>
                                    <View style={[styles.stepBadge, farms.length > 0 ? styles.stepBadgeActive : styles.stepBadgePending]}>
                                        <Text style={styles.stepNumberActive}>2</Text>
                                    </View>
                                    <View style={styles.stepTextCol}>
                                        <Text style={styles.stepTitle}>{t("khetiHub.step2Title")}</Text>
                                        <Text style={styles.stepDesc}>{t("khetiHub.step2Desc")}</Text>
                                    </View>
                                    <ChevronRight size={18} color={COLORS.textMuted} />
                                </Pressable>

                                <Pressable onPress={() => router.push(farms.length > 0 ? ROUTES.FARMING_EXPENSE_FORM : ROUTES.FARMING_FARM_FORM)} style={[styles.stepRow, styles.stepRowLast]}>
                                    <View style={[styles.stepBadge, styles.stepBadgePending]}>
                                        <Text style={styles.stepNumberPending}>3</Text>
                                    </View>
                                    <View style={styles.stepTextCol}>
                                        <Text style={styles.stepTitle}>{t("khetiHub.step3Title")}</Text>
                                        <Text style={styles.stepDesc}>{t("khetiHub.step3Desc")}</Text>
                                    </View>
                                    <ChevronRight size={18} color={COLORS.textMuted} />
                                </Pressable>

                                <AppButton title={farms.length === 0 ? `+ ${t("farms.addFarm")}` : `+ ${t("crops.addCrop")}`} onPress={handleOnboardingPrimaryCta} style={styles.onboardingCta} />

                                {farms.length > 0 ? (
                                    <AppButton
                                        title={t("khetiHub.openHubDirectly")}
                                        variant="outline"
                                        icon={<ArrowRight size={16} color={COLORS.primary} />}
                                        onPress={() => setSkipOnboarding(true)}
                                        style={styles.skipBtn}
                                    />
                                ) : null}
                            </AppCard>

                            <ScalePressable onPress={() => router.push(ROUTES.FARMING_CONTACTS)} contentStyle={styles.onboardingContactCard}>
                                <View style={[styles.iconTileSmall, { backgroundColor: COLORS.peachTint }]}>
                                    <Users size={18} color={COLORS.peach} />
                                </View>
                                <View style={styles.stepTextCol}>
                                    <Text style={styles.stepTitle}>{t("khetiHub.masterContacts")}</Text>
                                    <Text style={styles.stepDesc}>{t("khetiHub.contactsHelperTitle")}</Text>
                                </View>
                                <ChevronRight size={18} color={COLORS.textMuted} />
                            </ScalePressable>
                        </FadeInSlide>
                    ) : (
                        <>
                            {/* Clean Farm Picker + 4 Individual Season Pill Tabs (Zero Scrollbar) */}
                            <Pressable onPress={openFarmPicker} style={styles.farmPickerBar}>
                                <View style={styles.farmPickerLeft}>
                                    <View style={styles.farmIconTile}>
                                        <LandPlot size={16} color={COLORS.primary} />
                                    </View>
                                    <Text style={styles.farmPrefixLabel}>{t("khetiHub.farmFilterLabel")}:</Text>
                                    <Text style={styles.farmPickerText} numberOfLines={1}>
                                        {selectedFarmLabel}
                                    </Text>
                                </View>
                                <ChevronDown size={18} color={COLORS.textSecondary} />
                            </Pressable>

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

                            {/* Clean Elevated Year Ledger Card (Matches Reference Design) */}
                            <FadeInSlide offsetY={10}>
                                <View style={styles.ledgerCard}>
                                    <View style={styles.ledgerHeaderRow}>
                                        <View style={styles.ledgerHeaderTextCol}>
                                            <Text style={styles.ledgerCardTitle}>{t("khetiHub.ledgerSummaryPill")}</Text>
                                            <Text style={styles.ledgerCardSubtitle} numberOfLines={1}>
                                                {activeFarmYear ? `${activeFarmYear.label} • ` : ""}
                                                {selectedFarmLabel} • {activeSeasonLabel}
                                            </Text>
                                        </View>

                                        <View style={[styles.statusBadge, isProfit ? styles.statusBadgeProfit : styles.statusBadgeLoss]}>
                                            <Text style={[styles.statusBadgeText, isProfit ? styles.statusTextProfit : styles.statusTextLoss]}>
                                                {isProfit ? t("khetiHub.inProfit") : t("khetiHub.expenseHigher")}
                                            </Text>
                                        </View>
                                    </View>

                                    <Text style={styles.netLabel}>{isProfit ? t("khetiHub.netBalance") : t("khetiHub.netDeficit")}</Text>
                                    {isLoadingDashboard ? (
                                        <ActivityIndicator size="small" color={COLORS.primary} style={styles.balanceLoader} />
                                    ) : (
                                        <Text style={[styles.netAmount, !isProfit && styles.netAmountLoss]} numberOfLines={1}>
                                            {formatRupees(isProfit ? totals.netProfit : Math.abs(totals.netProfit))}
                                        </Text>
                                    )}

                                    {/* Income & Expense Row with Solid Circle Icons */}
                                    <View style={styles.incExpRow}>
                                        <View style={styles.incExpItem}>
                                            <View style={[styles.incExpCircle, { backgroundColor: COLORS.primary }]}>
                                                <ArrowDownLeft size={14} color={COLORS.textOnPrimary} />
                                            </View>
                                            <View style={styles.incExpTextCol}>
                                                <Text style={styles.incExpLabel}>{t("khetiHub.totalIncome")}</Text>
                                                <Text style={styles.incExpAmount} numberOfLines={1}>
                                                    {formatRupees(totals.totalIncome)}
                                                </Text>
                                                <Text style={styles.incExpSubText} numberOfLines={1}>
                                                    {t("khetiHub.receivedHint", { amount: formatRupees(totals.totalReceivedIncome) })}
                                                </Text>
                                            </View>
                                        </View>

                                        <View style={styles.incExpItem}>
                                            <View style={[styles.incExpCircle, { backgroundColor: COLORS.danger }]}>
                                                <ArrowUpRight size={14} color={COLORS.textOnPrimary} />
                                            </View>
                                            <View style={styles.incExpTextCol}>
                                                <Text style={styles.incExpLabel}>{t("khetiHub.totalExpense")}</Text>
                                                <Text style={styles.incExpAmount} numberOfLines={1}>
                                                    {formatRupees(totals.totalExpenses)}
                                                </Text>
                                                <Text style={styles.incExpSubText} numberOfLines={1}>
                                                    {t("khetiHub.paidHint", { amount: formatRupees(totals.totalPaidExpenses) })}
                                                </Text>
                                            </View>
                                        </View>
                                    </View>

                                    {/* Crisp Expense-of-Income Progress Bar */}
                                    <View style={styles.progressSection}>
                                        <View style={[styles.progressTrack, !hasIncome && !hasExpense && styles.progressTrackEmpty]}>
                                            {hasIncome || hasExpense ? <View style={[styles.progressFill, { width: `${expenseFillPct}%` }]} /> : null}
                                        </View>
                                        <Text style={styles.progressCaption}>
                                            {hasIncome ? t("khetiHub.expenseOfIncome", { pct: expenseOfIncomeRounded }) : hasExpense ? t("khetiHub.expenseOnlyHint") : t("khetiHub.noEntriesYet")}
                                        </Text>
                                    </View>

                                    {/* Bottom Warm Cream Strip: Receivable / Payable */}
                                    <View style={styles.bottomMetricsStrip}>
                                        <View style={styles.bottomMetricCol}>
                                            <Text style={styles.bottomMetricLabel} numberOfLines={1}>
                                                {t("khetiHub.receivable")}
                                            </Text>
                                            <Text style={[styles.bottomMetricValue, { color: COLORS.success }]} numberOfLines={1}>
                                                {formatRupees(totals.totalPendingReceive)}
                                            </Text>
                                        </View>

                                        <View style={styles.bottomMetricDivider} />

                                        <View style={styles.bottomMetricCol}>
                                            <Text style={styles.bottomMetricLabel} numberOfLines={1}>
                                                {t("khetiHub.payable")}
                                            </Text>
                                            <Text style={[styles.bottomMetricValue, { color: COLORS.accent }]} numberOfLines={1}>
                                                {formatRupees(totals.totalPendingPay)}
                                            </Text>
                                        </View>
                                    </View>
                                </View>
                            </FadeInSlide>

                            {/* 3 Tactile Quick Entry Action Buttons */}
                            <View style={styles.quickEntryRow}>
                                <ScalePressable
                                    onPress={() =>
                                        router.push({
                                            pathname: ROUTES.FARMING_EXPENSE_FORM,
                                            ...(activeFarmFilter ? { params: { defaultFarmId: activeFarmFilter } } : {}),
                                        })
                                    }
                                    style={styles.flexOne}
                                    contentStyle={styles.quickActionBtn}
                                >
                                    <View style={[styles.quickPlusCircle, { backgroundColor: COLORS.danger }]}>
                                        <Plus size={14} color={COLORS.textOnPrimary} />
                                    </View>
                                    <Text style={styles.quickActionText} numberOfLines={1}>
                                        {t("khetiHub.quickExpense").replace(/^\+\s*/, "")}
                                    </Text>
                                </ScalePressable>

                                <ScalePressable
                                    onPress={() =>
                                        router.push({
                                            pathname: ROUTES.FARMING_INCOME_FORM,
                                            ...(activeFarmFilter ? { params: { defaultFarmId: activeFarmFilter } } : {}),
                                        })
                                    }
                                    style={styles.flexOne}
                                    contentStyle={styles.quickActionBtn}
                                >
                                    <View style={[styles.quickPlusCircle, { backgroundColor: COLORS.success }]}>
                                        <Plus size={14} color={COLORS.textOnPrimary} />
                                    </View>
                                    <Text style={styles.quickActionText} numberOfLines={1}>
                                        {t("khetiHub.quickIncome").replace(/^\+\s*/, "")}
                                    </Text>
                                </ScalePressable>

                                <ScalePressable
                                    onPress={() =>
                                        router.push({
                                            pathname: ROUTES.FARMING_LABOUR_FORM,
                                            ...(activeFarmFilter ? { params: { defaultFarmId: activeFarmFilter } } : {}),
                                        })
                                    }
                                    style={styles.flexOne}
                                    contentStyle={styles.quickActionBtn}
                                >
                                    <View style={[styles.quickPlusCircle, { backgroundColor: COLORS.infoBlue }]}>
                                        <Plus size={14} color={COLORS.textOnPrimary} />
                                    </View>
                                    <Text style={styles.quickActionText} numberOfLines={1}>
                                        {t("khetiHub.quickLabour").replace(/^\+\s*/, "")}
                                    </Text>
                                </ScalePressable>
                            </View>

                            {/* મારી ખેતી — 1-Row Pastel-Tinted Interactive Module Boxes */}
                            <Text style={styles.sectionTitle}>{t("khetiHub.mastersTitle")}</Text>
                            <View style={styles.mastersRow}>
                                <ScalePressable onPress={() => router.push(ROUTES.FARMING_FARMS)} style={styles.flexOne} contentStyle={[styles.masterBox, styles.masterBoxFarm]}>
                                    <View style={styles.masterBoxTop}>
                                        <View style={styles.masterBoxIcon}>
                                            <LandPlot size={15} color={COLORS.primary} />
                                        </View>
                                        <View style={styles.masterBoxArrow}>
                                            <ChevronRight size={12} color={COLORS.primary} />
                                        </View>
                                    </View>
                                    <Text style={styles.masterBoxTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
                                        {t("khetiHub.masterFarms")}
                                    </Text>
                                    <Text style={styles.masterBoxSub} numberOfLines={1}>
                                        {openFarms.length > 0 ? farmsAreaDetail : t("khetiHub.farmTileSubZero")}
                                    </Text>
                                    <View style={styles.masterBoxBadge}>
                                        <Text style={[styles.masterBoxBadgeText, { color: COLORS.primary }]} numberOfLines={1}>
                                            {openFarms.length > 0 ? t("farms.totalFarmsCount", { count: openFarms.length }) : t("khetiHub.addShort")}
                                        </Text>
                                    </View>
                                </ScalePressable>

                                <ScalePressable
                                    onPress={() =>
                                        router.push({
                                            pathname: ROUTES.FARMING_CROPS,
                                            params: {
                                                ...(activeFarmFilter ? { defaultFarmId: activeFarmFilter } : {}),
                                                ...(selectedSeason !== "ALL" ? { defaultSeasonType: selectedSeason } : {}),
                                            },
                                        })
                                    }
                                    style={styles.flexOne}
                                    contentStyle={[styles.masterBox, styles.masterBoxCrop]}
                                >
                                    <View style={styles.masterBoxTop}>
                                        <View style={styles.masterBoxIcon}>
                                            <Sprout size={15} color={COLORS.mintGreen} />
                                        </View>
                                        <View style={styles.masterBoxArrow}>
                                            <ChevronRight size={12} color={COLORS.mintGreen} />
                                        </View>
                                    </View>
                                    <Text style={styles.masterBoxTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
                                        {t("khetiHub.masterCrops")}
                                    </Text>
                                    <Text style={styles.masterBoxSub} numberOfLines={1}>
                                        {crops.length > 0 ? t("crops.activeCount", { count: activeCropsCount }) : t("khetiHub.cropTileSubZero")}
                                    </Text>
                                    <View style={styles.masterBoxBadge}>
                                        <Text style={[styles.masterBoxBadgeText, { color: COLORS.mintGreen }]} numberOfLines={1}>
                                            {crops.length > 0 ? t("crops.totalCropsCount", { count: crops.length }) : t("khetiHub.addShort")}
                                        </Text>
                                    </View>
                                </ScalePressable>

                                <ScalePressable onPress={() => router.push(ROUTES.FARMING_CONTACTS)} style={styles.flexOne} contentStyle={[styles.masterBox, styles.masterBoxContact]}>
                                    <View style={styles.masterBoxTop}>
                                        <View style={styles.masterBoxIcon}>
                                            <Users size={15} color={COLORS.peach} />
                                        </View>
                                        <View style={styles.masterBoxArrow}>
                                            <ChevronRight size={12} color={COLORS.peach} />
                                        </View>
                                    </View>
                                    <Text style={styles.masterBoxTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
                                        {t("khetiHub.masterContacts")}
                                    </Text>
                                    <Text style={styles.masterBoxSub} numberOfLines={1}>
                                        {t("khetiHub.contactTileSub")}
                                    </Text>
                                    <View style={styles.masterBoxBadge}>
                                        <Text style={[styles.masterBoxBadgeText, { color: COLORS.peach }]} numberOfLines={1}>
                                            {externalContactsCount > 0 ? t("khetiHub.masterContactsSub", { count: externalContactsCount }) : t("khetiHub.addShort")}
                                        </Text>
                                    </View>
                                </ScalePressable>
                            </View>

                            {/* ખાતા અને હિસાબ — Vertical Khatabook Menu with Crisp Icons & Pill Badges */}
                            <Text style={styles.sectionTitle}>{t("khetiHub.ledgersTitle")}</Text>
                            <View style={styles.menuCard}>
                                <Pressable
                                    onPress={() =>
                                        router.push({
                                            pathname: ROUTES.FARMING_EXPENSES,
                                            ...(activeFarmFilter ? { params: { defaultFarmId: activeFarmFilter } } : {}),
                                        })
                                    }
                                    style={styles.menuRow}
                                >
                                    <View style={[styles.menuIconWrap, { backgroundColor: COLORS.dangerTint }]}>
                                        <ArrowUpRight size={18} color={COLORS.danger} />
                                    </View>
                                    <View style={styles.menuTextCol}>
                                        <Text style={styles.menuTitle}>{t("khetiHub.menuExpense")}</Text>
                                        <Text style={styles.menuSub} numberOfLines={1}>
                                            {t("khetiHub.menuExpenseSub", { count: counts.expensesCount })}
                                        </Text>
                                    </View>
                                    <View style={styles.menuNeutralPill}>
                                        <Text style={styles.menuNeutralPillText}>{formatRupees(totals.totalExpenses)}</Text>
                                    </View>
                                    <ChevronRight size={17} color={COLORS.textMuted} />
                                </Pressable>

                                <View style={styles.menuDivider} />

                                <Pressable
                                    onPress={() =>
                                        router.push({
                                            pathname: ROUTES.FARMING_INCOMES,
                                            ...(activeFarmFilter ? { params: { defaultFarmId: activeFarmFilter } } : {}),
                                        })
                                    }
                                    style={styles.menuRow}
                                >
                                    <View style={[styles.menuIconWrap, { backgroundColor: COLORS.successTint }]}>
                                        <ArrowDownLeft size={18} color={COLORS.success} />
                                    </View>
                                    <View style={styles.menuTextCol}>
                                        <Text style={styles.menuTitle}>{t("khetiHub.menuIncome")}</Text>
                                        <Text style={styles.menuSub} numberOfLines={1}>
                                            {t("khetiHub.menuIncomeSub", { count: counts.incomesCount })}
                                        </Text>
                                    </View>
                                    <View style={[styles.menuNeutralPill, { backgroundColor: COLORS.successTint }]}>
                                        <Text style={[styles.menuNeutralPillText, { color: COLORS.success }]}>{formatRupees(totals.totalIncome)}</Text>
                                    </View>
                                    <ChevronRight size={17} color={COLORS.textMuted} />
                                </Pressable>

                                <View style={styles.menuDivider} />

                                <Pressable
                                    onPress={() =>
                                        router.push({
                                            pathname: ROUTES.FARMING_LABOURS,
                                            ...(activeFarmFilter ? { params: { defaultFarmId: activeFarmFilter } } : {}),
                                        })
                                    }
                                    style={styles.menuRow}
                                >
                                    <View style={[styles.menuIconWrap, { backgroundColor: COLORS.infoBlueTint }]}>
                                        <HardHat size={18} color={COLORS.infoBlue} />
                                    </View>
                                    <View style={styles.menuTextCol}>
                                        <Text style={styles.menuTitle}>{t("khetiHub.menuLabour")}</Text>
                                        <Text style={styles.menuSub} numberOfLines={1}>
                                            {t("khetiHub.menuLabourSub")}
                                        </Text>
                                    </View>
                                    <ChevronRight size={17} color={COLORS.textMuted} />
                                </Pressable>

                                <View style={styles.menuDivider} />

                                <Pressable
                                    onPress={() =>
                                        router.push({
                                            pathname: ROUTES.FARMING_PENDING_DUES,
                                            ...(activeFarmFilter ? { params: { defaultFarmId: activeFarmFilter } } : {}),
                                        })
                                    }
                                    style={styles.menuRow}
                                >
                                    <View style={[styles.menuIconWrap, { backgroundColor: COLORS.warningTint }]}>
                                        <Clock size={18} color={COLORS.warning} />
                                    </View>
                                    <View style={styles.menuTextCol}>
                                        <Text style={styles.menuTitle}>{t("khetiHub.menuPending")}</Text>
                                        <Text style={styles.menuSub} numberOfLines={1}>
                                            {t("khetiHub.menuPendingSub", {
                                                rec: formatRupees(totals.totalPendingReceive),
                                                pay: formatRupees(totals.totalPendingPay),
                                            })}
                                        </Text>
                                    </View>
                                    <ChevronRight size={17} color={COLORS.textMuted} />
                                </Pressable>

                                <View style={styles.menuDivider} />

                                <Pressable
                                    onPress={() =>
                                        router.push({
                                            pathname: ROUTES.FARMING_SETTLEMENTS,
                                            ...(activeFarmFilter ? { params: { defaultFarmId: activeFarmFilter } } : {}),
                                        })
                                    }
                                    style={styles.menuRow}
                                >
                                    <View style={[styles.menuIconWrap, { backgroundColor: COLORS.primaryTint }]}>
                                        <Handshake size={18} color={COLORS.primary} />
                                    </View>
                                    <View style={styles.menuTextCol}>
                                        <Text style={styles.menuTitle}>{t("khetiHub.menuPartners")}</Text>
                                        <Text style={styles.menuSub} numberOfLines={1}>
                                            {t("khetiHub.menuPartnersSub")}
                                        </Text>
                                    </View>
                                    <ChevronRight size={17} color={COLORS.textMuted} />
                                </Pressable>
                            </View>

                            {/* ચાલુ પાક Preview Section */}
                            {filteredPreviewCrops.length > 0 ? (
                                <View style={styles.cropsPreviewSection}>
                                    <View style={styles.sectionHeaderRow}>
                                        <View style={styles.sectionTitleWithPill}>
                                            <Text style={styles.sectionTitleNoTop}>{t("khetiHub.activeCropsTitle")}</Text>
                                            <View style={styles.countMiniPill}>
                                                <Text style={styles.countMiniPillText}>{filteredPreviewCrops.length}</Text>
                                            </View>
                                        </View>
                                        <Pressable onPress={() => router.push(ROUTES.FARMING_CROPS)} hitSlop={8}>
                                            <Text style={styles.viewAllLink}>{t("khetiHub.viewAllCrops")}</Text>
                                        </Pressable>
                                    </View>

                                    {filteredPreviewCrops.map((crop) => (
                                        <CropCard
                                            key={crop.id}
                                            crop={crop}
                                            farmName={farmNameById.get(crop.farmId)}
                                            onPress={() =>
                                                router.push({
                                                    pathname: ROUTES.FARMING_CROP_FORM,
                                                    params: { id: crop.id },
                                                })
                                            }
                                        />
                                    ))}
                                </View>
                            ) : null}
                        </>
                    )}
                </ScrollView>
            )}

            {/* Farm Filter Bottom Sheet Modal with Radio Buttons, Badges & Apply Button */}
            <Modal visible={farmModalVisible} transparent animationType="slide" onRequestClose={() => setFarmModalVisible(false)}>
                <View style={styles.modalBackdrop}>
                    <Pressable style={StyleSheet.absoluteFill} onPress={() => setFarmModalVisible(false)} />
                    <View style={styles.modalSheet}>
                        <View style={styles.dragHandle} />
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>{t("khetiHub.selectFarm")}</Text>
                            <Pressable onPress={() => setFarmModalVisible(false)} hitSlop={8}>
                                <X size={20} color={COLORS.textSecondary} />
                            </Pressable>
                        </View>

                        <FlatList
                            data={[
                                {
                                    id: "ALL",
                                    name: t("khetiHub.allFarms"),
                                    subtitle: allFarmsModalSubtitle,
                                    landType: null as LAND_TYPE | null,
                                },
                                ...openFarms.map((f) => ({
                                    id: f.id,
                                    name: f.name,
                                    subtitle: [`${f.areaValue} ${t(`farms.areaUnits.${f.areaUnit}`)}`, f.village].filter(Boolean).join(" • "),
                                    landType: f.landType,
                                })),
                            ]}
                            keyExtractor={(item) => item.id}
                            renderItem={({ item }) => {
                                const isSelected = draftFarmId === item.id;
                                const badgeColors = item.landType ? LAND_BADGE_COLORS[item.landType] : null;
                                return (
                                    <Pressable onPress={() => setDraftFarmId(item.id)} style={[styles.modalOption, isSelected && styles.modalOptionSelected]}>
                                        <View style={[styles.radioOuter, isSelected && styles.radioOuterSelected]}>{isSelected ? <View style={styles.radioInner} /> : null}</View>
                                        <View style={styles.modalOptionTextCol}>
                                            <Text style={[styles.modalOptionTitle, isSelected && styles.modalOptionTitleSelected]} numberOfLines={1}>
                                                {item.name}
                                            </Text>
                                            <Text style={styles.modalOptionSub} numberOfLines={1}>
                                                {item.subtitle}
                                            </Text>
                                        </View>
                                        {badgeColors && item.landType ? (
                                            <View style={[styles.landTypeBadge, { backgroundColor: badgeColors.bg }]}>
                                                <Text style={[styles.landTypeBadgeText, { color: badgeColors.text }]}>{t(`farms.landTypes.${item.landType}`)}</Text>
                                            </View>
                                        ) : null}
                                    </Pressable>
                                );
                            }}
                        />

                        <View style={styles.modalFooter}>
                            <AppButton title={t("khetiHub.applyFilter")} onPress={applyFarmFilter} />
                        </View>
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
        justifyContent: "space-between",
        paddingHorizontal: SPACING.md,
        paddingTop: SPACING.sm,
        paddingBottom: SPACING.sm,
    },
    title: {
        fontSize: FONT_SIZES.xl,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    center: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    scrollContent: {
        paddingHorizontal: SPACING.md,
        paddingBottom: SPACING.xxl,
    },
    newYearBanner: {
        backgroundColor: COLORS.primaryTint,
        borderWidth: 1,
        borderColor: COLORS.primary,
        borderRadius: RADIUS.lg,
        padding: SPACING.md,
        marginBottom: SPACING.md,
        gap: SPACING.sm,
    },
    newYearBannerTop: {
        flexDirection: "row",
        alignItems: "flex-start",
        gap: SPACING.sm,
    },
    newYearBannerIcon: {
        width: 34,
        height: 34,
        borderRadius: RADIUS.md,
        backgroundColor: COLORS.surface,
        alignItems: "center",
        justifyContent: "center",
    },
    newYearBannerTextCol: {
        flex: 1,
        gap: 2,
    },
    newYearBannerTitle: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "800",
        color: COLORS.primary,
    },
    newYearBannerSub: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        lineHeight: 17,
    },
    newYearBannerActions: {
        flexDirection: "row",
        justifyContent: "flex-end",
        gap: SPACING.sm,
    },
    newYearLaterBtn: {
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.xs + 2,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.surface,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    newYearLaterText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    newYearActivateBtn: {
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.xs + 2,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.primary,
        minWidth: 96,
        alignItems: "center",
    },
    newYearActivateText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.textOnPrimary,
    },
    onboardingCard: {
        marginTop: SPACING.xs,
    },
    onboardingTitle: {
        fontSize: FONT_SIZES.lg,
        fontWeight: "800",
        color: COLORS.textPrimary,
        marginBottom: 4,
    },
    onboardingSubtitle: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.textSecondary,
        lineHeight: 20,
        marginBottom: SPACING.md,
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
        width: 30,
        height: 30,
        borderRadius: RADIUS.pill,
        alignItems: "center",
        justifyContent: "center",
    },
    stepBadgeDone: {
        backgroundColor: COLORS.primary,
    },
    stepBadgeActive: {
        backgroundColor: COLORS.primaryTint,
        borderWidth: 1.5,
        borderColor: COLORS.primary,
    },
    stepBadgePending: {
        backgroundColor: COLORS.surfaceMuted,
    },
    stepNumberActive: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "800",
        color: COLORS.primary,
    },
    stepNumberPending: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textMuted,
    },
    stepTextCol: {
        flex: 1,
    },
    stepTitle: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    stepDesc: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        marginTop: 2,
    },
    onboardingCta: {
        marginTop: SPACING.md,
    },
    skipBtn: {
        marginTop: SPACING.sm,
    },
    onboardingContactCard: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.lg,
        borderWidth: 1,
        borderColor: COLORS.border,
        padding: SPACING.md,
        marginTop: SPACING.md,
    },
    iconTileSmall: {
        width: 38,
        height: 38,
        borderRadius: RADIUS.md,
        alignItems: "center",
        justifyContent: "center",
    },
    farmPickerBar: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.md,
        borderWidth: 1,
        borderColor: COLORS.border,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 10,
        marginBottom: SPACING.sm,
    },
    farmPickerLeft: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        marginRight: SPACING.sm,
    },
    farmIconTile: {
        width: 28,
        height: 28,
        borderRadius: RADIUS.sm,
        backgroundColor: COLORS.primaryTint,
        alignItems: "center",
        justifyContent: "center",
    },
    farmPrefixLabel: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    farmPickerText: {
        flex: 1,
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    filterScroll: {
        flexGrow: 0,
        marginBottom: SPACING.md,
    },
    filterScrollContent: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.xs,
    },
    filterChip: {
        paddingHorizontal: SPACING.md,
        paddingVertical: 7,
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
    ledgerCard: {
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.lg,
        borderWidth: 1,
        borderColor: "#E5DFD5",
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.sm + 4,
        shadowColor: "#1F2937",
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.06,
        shadowRadius: 10,
        elevation: 3,
    },
    ledgerHeaderRow: {
        flexDirection: "row",
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: SPACING.sm,
        marginBottom: SPACING.xs + 2,
    },
    ledgerHeaderTextCol: {
        flex: 1,
    },
    ledgerCardTitle: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    ledgerCardSubtitle: {
        fontSize: 11,
        fontWeight: "600",
        color: COLORS.textSecondary,
        marginTop: 1,
    },
    statusBadge: {
        paddingHorizontal: 10,
        paddingVertical: 3,
        borderRadius: RADIUS.pill,
    },
    statusBadgeProfit: {
        backgroundColor: COLORS.successTint,
    },
    statusBadgeLoss: {
        backgroundColor: COLORS.dangerTint,
    },
    statusBadgeText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "800",
    },
    statusTextProfit: {
        color: COLORS.success,
    },
    statusTextLoss: {
        color: COLORS.danger,
    },
    netLabel: {
        fontSize: 11,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    netAmount: {
        fontSize: 25,
        fontWeight: "800",
        color: COLORS.primary,
        marginTop: 1,
        letterSpacing: -0.3,
    },
    netAmountLoss: {
        color: COLORS.danger,
    },
    balanceLoader: {
        alignSelf: "flex-start",
        marginVertical: SPACING.xs + 2,
    },
    incExpRow: {
        flexDirection: "row",
        gap: SPACING.md,
        marginTop: SPACING.sm + 2,
    },
    incExpItem: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
    },
    incExpCircle: {
        width: 26,
        height: 26,
        borderRadius: RADIUS.pill,
        alignItems: "center",
        justifyContent: "center",
    },
    incExpTextCol: {
        flex: 1,
    },
    incExpLabel: {
        fontSize: 11,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    incExpAmount: {
        fontSize: FONT_SIZES.sm + 1,
        fontWeight: "800",
        color: COLORS.textPrimary,
        marginTop: 1,
    },
    incExpSubText: {
        fontSize: 10.5,
        fontWeight: "600",
        color: COLORS.textSecondary,
        marginTop: 1,
    },
    progressSection: {
        marginTop: SPACING.sm + 2,
    },
    progressTrack: {
        height: 5,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.successTint,
        overflow: "hidden",
    },
    progressTrackEmpty: {
        backgroundColor: COLORS.surfaceMuted,
    },
    progressFill: {
        height: "100%",
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.danger,
    },
    progressCaption: {
        fontSize: 11,
        fontWeight: "600",
        color: COLORS.textSecondary,
        marginTop: 4,
    },
    bottomMetricsStrip: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: COLORS.background,
        borderRadius: RADIUS.md,
        paddingVertical: SPACING.sm,
        paddingHorizontal: SPACING.sm,
        marginTop: SPACING.sm + 2,
    },
    bottomMetricCol: {
        flex: 1,
        paddingHorizontal: SPACING.sm,
    },
    bottomMetricDivider: {
        width: 1,
        height: 28,
        backgroundColor: COLORS.border,
    },
    bottomMetricLabel: {
        fontSize: 11,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    bottomMetricValue: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "800",
        marginTop: 2,
    },
    quickEntryRow: {
        flexDirection: "row",
        gap: SPACING.sm,
        marginTop: SPACING.md,
    },
    flexOne: {
        flex: 1,
    },
    quickActionBtn: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        minHeight: TOUCH_TARGET.smallHeight,
        paddingHorizontal: SPACING.xs,
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.md,
        borderWidth: 1,
        borderColor: COLORS.border,
        shadowColor: "#1F2937",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.04,
        shadowRadius: 4,
        elevation: 1,
    },
    quickPlusCircle: {
        width: 22,
        height: 22,
        borderRadius: RADIUS.pill,
        alignItems: "center",
        justifyContent: "center",
    },
    quickActionText: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    sectionTitle: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
        color: COLORS.textPrimary,
        marginTop: SPACING.lg,
        marginBottom: SPACING.sm,
    },
    sectionTitleNoTop: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    sectionTitleWithPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.xs + 2,
    },
    countMiniPill: {
        backgroundColor: COLORS.primaryTint,
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: RADIUS.pill,
    },
    countMiniPillText: {
        fontSize: 11,
        fontWeight: "800",
        color: COLORS.primary,
    },
    mastersRow: {
        flexDirection: "row",
        gap: SPACING.sm,
    },
    masterBox: {
        borderRadius: RADIUS.md,
        borderWidth: 1,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: SPACING.sm,
        shadowColor: "#1F2937",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 5,
        elevation: 2,
    },
    masterBoxFarm: {
        backgroundColor: "#ECF7EF",
        borderColor: "#C5E4CE",
    },
    masterBoxCrop: {
        backgroundColor: "#EAF7F3",
        borderColor: "#BDE7DA",
    },
    masterBoxContact: {
        backgroundColor: "#FDF3E7",
        borderColor: "#F5D9B5",
    },
    masterBoxTop: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: SPACING.xs + 1,
    },
    masterBoxIcon: {
        width: 28,
        height: 28,
        borderRadius: RADIUS.sm,
        backgroundColor: COLORS.surface,
        alignItems: "center",
        justifyContent: "center",
        shadowColor: "#1F2937",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.06,
        shadowRadius: 2,
        elevation: 1,
    },
    masterBoxArrow: {
        width: 20,
        height: 20,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.surface,
        alignItems: "center",
        justifyContent: "center",
    },
    masterBoxTitle: {
        fontSize: FONT_SIZES.sm + 1,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    masterBoxSub: {
        fontSize: 11,
        fontWeight: "600",
        color: COLORS.textSecondary,
        marginTop: 1,
    },
    masterBoxBadge: {
        alignSelf: "flex-start",
        marginTop: SPACING.xs + 2,
        backgroundColor: COLORS.surface,
        paddingHorizontal: 7,
        paddingVertical: 2,
        borderRadius: RADIUS.pill,
    },
    masterBoxBadgeText: {
        fontSize: 11,
        fontWeight: "800",
    },
    menuCard: {
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.lg,
        borderWidth: 1,
        borderColor: COLORS.border,
        overflow: "hidden",
        shadowColor: "#1F2937",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 6,
        elevation: 2,
    },
    menuRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
        paddingHorizontal: SPACING.md,
        paddingVertical: 14,
    },
    menuIconWrap: {
        width: 38,
        height: 38,
        borderRadius: RADIUS.md,
        alignItems: "center",
        justifyContent: "center",
    },
    menuTextCol: {
        flex: 1,
    },
    menuTitle: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    menuSub: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        marginTop: 2,
    },
    menuNeutralPill: {
        backgroundColor: COLORS.surfaceMuted,
        paddingHorizontal: 9,
        paddingVertical: 4,
        borderRadius: RADIUS.pill,
        marginRight: 2,
    },
    menuNeutralPillText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    menuDivider: {
        height: 1,
        backgroundColor: COLORS.surfaceMuted,
        marginLeft: 64,
    },
    cropsPreviewSection: {
        marginTop: SPACING.lg,
    },
    sectionHeaderRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: SPACING.sm,
    },
    viewAllLink: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.primary,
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
        paddingTop: SPACING.sm,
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
        paddingVertical: 13,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.surfaceMuted,
    },
    modalOptionSelected: {
        backgroundColor: "#F6FBF7",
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
        borderColor: COLORS.primary,
    },
    radioInner: {
        width: 10,
        height: 10,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.primary,
    },
    modalOptionTextCol: {
        flex: 1,
    },
    modalOptionTitle: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    modalOptionTitleSelected: {
        color: COLORS.primary,
    },
    modalOptionSub: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        marginTop: 2,
    },
    landTypeBadge: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: RADIUS.pill,
    },
    landTypeBadgeText: {
        fontSize: 11,
        fontWeight: "700",
    },
    modalFooter: {
        padding: SPACING.md,
        borderTopWidth: 1,
        borderTopColor: COLORS.surfaceMuted,
    },
});
