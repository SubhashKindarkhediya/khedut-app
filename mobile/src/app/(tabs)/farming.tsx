import AsyncStorage from "@react-native-async-storage/async-storage";
import { useMutation, useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { ArrowDownLeft, ArrowRight, ArrowUpRight, Calendar, Check, ChevronRight, Clock, Handshake, HardHat, LandPlot, Plus, Sprout, Users } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { AppButton, AppCard, FadeInSlide, FarmYearSwitcher, ScalePressable, ScreenWrapper, ViewingOldYearBanner } from "@/components/ui";
import { COLORS, COMMON_STATUS, CROP_STATUS, FONT_SIZES, LAND_TYPE, META_APPROVAL_STATUS, RADIUS, ROUTES, SPACING, TOUCH_TARGET } from "@/constants";
import { CropCard } from "@/modules/farming/CropCard";
import { YearCarryForwardCard } from "@/modules/farming/YearCarryForwardCard";
import { KhetiHisabIcon } from "@/modules/home/KhetiHisabIcon";
import { contactService, cropService, farmService, farmYearService, reportService, userFarmMetaService } from "@/services";
import { showErrorToast, useAppStore } from "@/store";
import { extractApiErrorMessage, formatRupees, getOpenFarmsForYear, getPreviousFarmYear, getSuggestedFarmYear, parseFarmYearStartYear } from "@/utils";

export default function FarmingScreen() {
    const { t } = useTranslation();
    const farmYears = useAppStore((state) => state.farmYears);
    const activeFarmYear = useAppStore((state) => state.activeFarmYear);
    const setActiveFarmYear = useAppStore((state) => state.setActiveFarmYear);
    const loadFarmYears = useAppStore((state) => state.loadFarmYears);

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

    const {
        data: dashboard,
        refetch: refetchDashboard,
        isRefetching: isRefetchingDashboard,
    } = useQuery({
        queryKey: ["dashboard", activeFarmYear?.id],
        queryFn: () =>
            reportService.getDashboard({
                farmYearId: activeFarmYear?.id,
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

    const activeCropsCount = useMemo(() => crops.filter((crop) => crop.status === CROP_STATUS.ACTIVE).length, [crops]);

    const previewCrops = useMemo(() => {
        const activeOnly = crops.filter((c) => c.status === CROP_STATUS.ACTIVE);
        return (activeOnly.length > 0 ? activeOnly : crops).slice(0, 3);
    }, [crops]);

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

    const handleRefreshAll = () => {
        void refetchFarms();
        void refetchCrops();
        void refetchContacts();
        if (farms.length > 0 && activeFarmYear?.id) {
            void refetchDashboard();
        }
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
                <View style={styles.headerLeft}>
                    <View style={styles.headerIconBadge}>
                        <KhetiHisabIcon size={26} />
                    </View>
                    <View style={styles.headerTitleCol}>
                        <Text style={styles.title} numberOfLines={1}>
                            {t("farms.title")}
                        </Text>
                        <Text style={styles.headerSubtitle} numberOfLines={1}>
                            {t("khetiHub.headerSubtitle")}
                        </Text>
                    </View>
                </View>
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
                            {/* મારી ખેતી — 1-Row Pastel-Tinted Interactive Module Boxes */}
                            <View style={styles.sectionHeaderBlock}>
                                <Text style={styles.sectionTitleFirst}>{t("khetiHub.mastersTitle")}</Text>
                                <Text style={styles.sectionSubtitle}>{t("khetiHub.mastersSubtitle")}</Text>
                            </View>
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

                                <ScalePressable onPress={() => router.push(ROUTES.FARMING_CROPS)} style={styles.flexOne} contentStyle={[styles.masterBox, styles.masterBoxCrop]}>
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

                            {/* નવી એન્ટ્રી ઉમેરો — 3 Tactile Quick Entry Action Buttons */}
                            <Text style={styles.sectionTitle}>{t("khetiHub.quickEntryTitle")}</Text>
                            <View style={styles.quickEntryRow}>
                                <ScalePressable onPress={() => router.push(ROUTES.FARMING_EXPENSE_FORM)} style={styles.flexOne} contentStyle={styles.quickActionBtn}>
                                    <View style={[styles.quickPlusCircle, { backgroundColor: COLORS.danger }]}>
                                        <Plus size={14} color={COLORS.textOnPrimary} />
                                    </View>
                                    <Text style={styles.quickActionText} numberOfLines={1}>
                                        {t("khetiHub.quickExpense").replace(/^\+\s*/, "")}
                                    </Text>
                                </ScalePressable>

                                <ScalePressable onPress={() => router.push(ROUTES.FARMING_INCOME_FORM)} style={styles.flexOne} contentStyle={styles.quickActionBtn}>
                                    <View style={[styles.quickPlusCircle, { backgroundColor: COLORS.success }]}>
                                        <Plus size={14} color={COLORS.textOnPrimary} />
                                    </View>
                                    <Text style={styles.quickActionText} numberOfLines={1}>
                                        {t("khetiHub.quickIncome").replace(/^\+\s*/, "")}
                                    </Text>
                                </ScalePressable>

                                <ScalePressable onPress={() => router.push(ROUTES.FARMING_LABOUR_FORM)} style={styles.flexOne} contentStyle={styles.quickActionBtn}>
                                    <View style={[styles.quickPlusCircle, { backgroundColor: COLORS.infoBlue }]}>
                                        <Plus size={14} color={COLORS.textOnPrimary} />
                                    </View>
                                    <Text style={styles.quickActionText} numberOfLines={1}>
                                        {t("khetiHub.quickLabour").replace(/^\+\s*/, "")}
                                    </Text>
                                </ScalePressable>
                            </View>

                            {/* ખાતા અને હિસાબ — Vertical Khatabook Menu with Crisp Icons & Pill Badges */}
                            <Text style={styles.sectionTitle}>{t("khetiHub.ledgersTitle")}</Text>
                            <View style={styles.menuCard}>
                                <Pressable onPress={() => router.push(ROUTES.FARMING_EXPENSES)} style={styles.menuRow}>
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

                                <Pressable onPress={() => router.push(ROUTES.FARMING_INCOMES)} style={styles.menuRow}>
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

                                <Pressable onPress={() => router.push(ROUTES.FARMING_LABOURS)} style={styles.menuRow}>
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

                                <Pressable onPress={() => router.push(ROUTES.FARMING_PENDING_DUES)} style={styles.menuRow}>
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

                                <Pressable onPress={() => router.push(ROUTES.FARMING_SETTLEMENTS)} style={styles.menuRow}>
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
                            {previewCrops.length > 0 ? (
                                <View style={styles.cropsPreviewSection}>
                                    <View style={styles.sectionHeaderRow}>
                                        <View style={styles.sectionTitleWithPill}>
                                            <Text style={styles.sectionTitleNoTop}>{t("khetiHub.activeCropsTitle")}</Text>
                                            <View style={styles.countMiniPill}>
                                                <Text style={styles.countMiniPillText}>{previewCrops.length}</Text>
                                            </View>
                                        </View>
                                        <Pressable onPress={() => router.push(ROUTES.FARMING_CROPS)} hitSlop={8}>
                                            <Text style={styles.viewAllLink}>{t("khetiHub.viewAllCrops")}</Text>
                                        </Pressable>
                                    </View>

                                    {previewCrops.map((crop) => (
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
        </ScreenWrapper>
    );
}

const styles = StyleSheet.create({
    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: SPACING.sm,
        paddingHorizontal: SPACING.md,
        paddingTop: SPACING.sm + 2,
        paddingBottom: SPACING.sm + 4,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.border,
    },
    headerLeft: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm + 2,
    },
    headerIconBadge: {
        width: 40,
        height: 40,
        borderRadius: RADIUS.md,
        backgroundColor: COLORS.primaryTint,
        borderWidth: 1,
        borderColor: "#C5E4CE",
        alignItems: "center",
        justifyContent: "center",
    },
    headerTitleCol: {
        flex: 1,
    },
    title: {
        fontSize: FONT_SIZES.lg + 1,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    headerSubtitle: {
        fontSize: 11,
        fontWeight: "600",
        color: COLORS.textSecondary,
        marginTop: 1,
    },
    center: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    scrollContent: {
        paddingTop: SPACING.md,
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
    quickEntryRow: {
        flexDirection: "row",
        gap: SPACING.sm,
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
    sectionHeaderBlock: {
        marginTop: SPACING.xs,
        marginBottom: SPACING.sm,
        gap: 2,
    },
    sectionTitleFirst: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    sectionSubtitle: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "500",
        color: COLORS.textSecondary,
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
});
