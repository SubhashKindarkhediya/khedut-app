import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { Archive, ArrowLeft, Calendar, CheckCircle2, Edit3, LandPlot, MapPin, Pencil, Plus, RotateCcw, Sprout, Trash2, UserMinus, Users } from "lucide-react-native";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { AppButton, AppCard, FarmYearSwitcher, ScreenWrapper } from "@/components/ui";
import {
    COLORS,
    CROP_STATUS,
    EXPENSE_CATEGORY,
    FONT_SIZES,
    LAND_TYPE,
    META_APPROVAL_STATUS,
    META_MEMBER_TYPE,
    META_RECORD_TYPE,
    PARTNER_INPUT_EXPENSE_CATEGORIES,
    RADIUS,
    ROUTES,
    SEASON_TYPE,
    SPACING,
    TOUCH_TARGET,
} from "@/constants";
import { PartnerMetaModal } from "@/modules/farming/PartnerMetaModal";
import { contactService, cropService, farmService, userFarmMetaService } from "@/services";
import { showErrorToast, showSuccessToast, useAppStore } from "@/store";
import type { ICrop, IUserFarmMeta } from "@/types";
import { extractApiErrorMessage, formatDisplayDate, formatRupees, getPreviousFarmYear, isFarmClosedInYear } from "@/utils";

type TFarmDetailTab = "MEMBERS" | "CROPS";

const LAND_BADGE_COLORS: Record<LAND_TYPE, { bg: string; text: string }> = {
    [LAND_TYPE.OWN]: { bg: COLORS.successTint, text: COLORS.success },
    [LAND_TYPE.LEASED]: { bg: COLORS.warningTint, text: COLORS.warning },
    [LAND_TYPE.SHARECROP]: { bg: COLORS.mintGreenTint, text: COLORS.mintGreen },
};

const CROP_STATUS_PALETTE: Record<CROP_STATUS, { bg: string; text: string }> = {
    [CROP_STATUS.ACTIVE]: { bg: COLORS.mintGreenTint, text: COLORS.mintGreen },
    [CROP_STATUS.HARVESTED]: { bg: COLORS.accentTint, text: COLORS.warning },
    [CROP_STATUS.CLOSED]: { bg: COLORS.surfaceMuted, text: COLORS.textSecondary },
};

const SEASON_PALETTE: Record<SEASON_TYPE, { bg: string; text: string }> = {
    [SEASON_TYPE.KHARIF]: { bg: COLORS.primaryTint, text: COLORS.primary },
    [SEASON_TYPE.RABI]: { bg: COLORS.infoBlueTint, text: COLORS.infoBlue },
    [SEASON_TYPE.SUMMER]: { bg: COLORS.peachTint, text: COLORS.peach },
    [SEASON_TYPE.YEARLONG]: { bg: COLORS.surfaceMuted, text: COLORS.textPrimary },
};

export default function FarmDetailScreen() {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const params = useLocalSearchParams<{ id?: string }>();
    const farmId = params.id || "";
    const farmYears = useAppStore((state) => state.farmYears);
    const activeFarmYear = useAppStore((state) => state.activeFarmYear);
    const [activeTab, setActiveTab] = useState<TFarmDetailTab>("MEMBERS");
    const [partnerModalVisible, setPartnerModalVisible] = useState(false);
    const [editingMeta, setEditingMeta] = useState<IUserFarmMeta | null>(null);

    const { data: farm, isLoading: isLoadingFarm } = useQuery({
        queryKey: ["farm", farmId],
        queryFn: () => farmService.getById(farmId),
        enabled: Boolean(farmId),
    });

    const { data: contacts = [] } = useQuery({
        queryKey: ["contacts"],
        queryFn: () => contactService.getAll(),
    });

    const { data: metaList = [], isLoading: isLoadingMeta } = useQuery({
        queryKey: ["farmMeta", farmId, activeFarmYear?.id],
        queryFn: () =>
            userFarmMetaService.getAll({
                farmId,
                ...(activeFarmYear?.id ? { farmYearId: activeFarmYear.id } : {}),
                status: META_APPROVAL_STATUS.ACCEPTED,
            }),
        enabled: Boolean(farmId),
    });

    const { data: farmCrops = [], isLoading: isLoadingCrops } = useQuery({
        queryKey: ["crops", activeFarmYear?.id, farmId],
        queryFn: () =>
            cropService.getAll({
                farmId,
                ...(activeFarmYear?.id ? { farmYearId: activeFarmYear.id } : {}),
            }),
        enabled: Boolean(farmId && activeFarmYear?.id),
    });

    const contactById = useMemo(() => {
        const map = new Map<string, (typeof contacts)[number]>();
        for (const contact of contacts) {
            map.set(contact.id, contact);
        }
        return map;
    }, [contacts]);

    const externalMetas = useMemo(() => metaList.filter((m) => m.memberType !== META_MEMBER_TYPE.OWNER && !m.isSelfMeta), [metaList]);
    const isClosedInCurrentYear = isFarmClosedInYear(farm, activeFarmYear?.id);
    const previousFarmYear = useMemo(() => getPreviousFarmYear(farmYears, activeFarmYear), [farmYears, activeFarmYear]);

    const { data: prevYearFarmMetas = [] } = useQuery({
        queryKey: ["farmMeta", farmId, previousFarmYear?.id, "prevPreview"],
        queryFn: () =>
            userFarmMetaService.getAll({
                farmId,
                farmYearId: previousFarmYear?.id,
                status: META_APPROVAL_STATUS.ACCEPTED,
            }),
        enabled: Boolean(farmId && previousFarmYear?.id && activeFarmYear?.id && externalMetas.length === 0),
    });

    const prevYearExternalMetas = useMemo(() => prevYearFarmMetas.filter((m) => m.memberType !== META_MEMBER_TYPE.OWNER && !m.isSelfMeta), [prevYearFarmMetas]);

    const ownerSummary = useMemo(() => {
        const farmArea = Number(farm?.areaValue ?? 0);
        let expWeighted = 0;
        let incWeighted = 0;
        let hasSharePartner = false;
        let payableRentTotal = 0;
        let receivableRentTotal = 0;

        for (const m of externalMetas) {
            if (m.metaType === META_RECORD_TYPE.LEASE && m.leaseDetails) {
                if (m.memberType === META_MEMBER_TYPE.TENANT) {
                    receivableRentTotal += Number(m.leaseDetails.yearlyRent ?? 0);
                } else {
                    payableRentTotal += Number(m.leaseDetails.yearlyRent ?? 0);
                }
                continue;
            }
            if (m.metaType === META_RECORD_TYPE.MEMBERSHIP) {
                hasSharePartner = true;
                const ratio = m.allocatedAreaValue && farmArea > 0 ? Math.min(1, Number(m.allocatedAreaValue) / farmArea) : 1;
                expWeighted += Number(m.expenseSharePct ?? 0) * ratio;
                incWeighted += Number(m.incomeSharePct ?? 0) * ratio;
            }
        }

        return {
            hasSharePartner,
            ownerExpPct: Number(Math.max(0, 100 - expWeighted).toFixed(2)),
            ownerIncPct: Number(Math.max(0, 100 - incWeighted).toFixed(2)),
            payableRentTotal,
            receivableRentTotal,
        };
    }, [externalMetas, farm?.areaValue]);

    const cropNameById = useMemo(() => {
        const map = new Map<string, string>();
        for (const c of farmCrops) {
            map.set(c.id, c.cropName);
        }
        return map;
    }, [farmCrops]);

    const yearStatusMutation = useMutation({
        mutationFn: (isClosed: boolean) =>
            farmService.updateYearStatus(farmId, {
                farmYearId: activeFarmYear?.id as string,
                isClosed,
            }),
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["farm", farmId] }),
                queryClient.invalidateQueries({ queryKey: ["farms"] }),
                queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
                queryClient.invalidateQueries({ queryKey: ["settlementCalculate"] }),
            ]);
        },
        onError: (error) => {
            showErrorToast(extractApiErrorMessage(error));
        },
    });

    const copyPrevYearMutation = useMutation({
        mutationFn: () =>
            userFarmMetaService.carryForwardYear({
                sourceFarmYearId: previousFarmYear?.id,
                targetFarmYearId: activeFarmYear?.id as string,
                farms: [{ farmId, keepOpen: true, copyMembers: true }],
            }),
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["farmMeta", farmId, activeFarmYear?.id] }),
                queryClient.invalidateQueries({ queryKey: ["farm", farmId] }),
                queryClient.invalidateQueries({ queryKey: ["farms"] }),
                queryClient.invalidateQueries({ queryKey: ["settlementCalculate"] }),
                queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
            ]);
        },
        onError: (error) => {
            showErrorToast(extractApiErrorMessage(error));
        },
    });

    const deleteFarmMutation = useMutation({
        mutationFn: () => farmService.remove(farmId),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ["farms"] });
            router.back();
        },
        onError: (error) => {
            if (activeFarmYear?.id && !isClosedInCurrentYear) {
                Alert.alert(t("farms.cannotDeleteCloseTitle"), t("farms.cannotDeleteCloseSub", { year: activeFarmYear.label }), [
                    { text: t("common.cancel"), style: "cancel" },
                    {
                        text: t("farms.closeForYearBtn", { year: activeFarmYear.label }),
                        onPress: () => yearStatusMutation.mutate(true),
                    },
                ]);
                return;
            }
            showErrorToast(extractApiErrorMessage(error));
        },
    });

    const confirmCloseForYear = () => {
        if (!activeFarmYear?.id) {
            return;
        }
        Alert.alert(t("farms.closeConfirmTitle", { year: activeFarmYear.label }), t("farms.closeConfirmSub", { name: farm?.name || "", year: activeFarmYear.label }), [
            { text: t("common.cancel"), style: "cancel" },
            { text: t("farms.closeForYearBtn", { year: activeFarmYear.label }), style: "destructive", onPress: () => yearStatusMutation.mutate(true) },
        ]);
    };

    const markLeftMutation = useMutation({
        mutationFn: (metaId: string) => userFarmMetaService.updateStatus(metaId, META_APPROVAL_STATUS.LEFT),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ["farmMeta", farmId, activeFarmYear?.id] });
        },
        onError: (error) => {
            showErrorToast(extractApiErrorMessage(error));
        },
    });

    const confirmDeleteFarm = () => {
        Alert.alert(t("actions.delete"), t("farms.deleteConfirm", { name: farm?.name || "" }), [
            { text: t("common.no"), style: "cancel" },
            { text: t("common.yes"), style: "destructive", onPress: () => deleteFarmMutation.mutate() },
        ]);
    };

    const deleteCropMutation = useMutation({
        mutationFn: (cropId: string) => cropService.remove(cropId),
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["crops"] }),
                queryClient.invalidateQueries({ queryKey: ["farmMeta"] }),
                queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
            ]);
            showSuccessToast(t("crops.deletedSuccess"));
        },
        onError: (error) => {
            showErrorToast(extractApiErrorMessage(error));
        },
    });

    const confirmDeleteCrop = (crop: ICrop) => {
        Alert.alert(t("actions.delete"), t("crops.deleteConfirm", { name: crop.cropName }), [
            { text: t("common.no"), style: "cancel" },
            { text: t("common.yes"), style: "destructive", onPress: () => deleteCropMutation.mutate(crop.id) },
        ]);
    };

    const handleOpenPartnerModal = (metaToEdit?: IUserFarmMeta | null) => {
        if (!activeFarmYear?.id) {
            showErrorToast(t("partnerMeta.needYearAlert"));
            return;
        }
        setEditingMeta(metaToEdit ?? null);
        setPartnerModalVisible(true);
    };

    const addressParts = [farm?.village, farm?.taluka, farm?.district].filter(Boolean);
    const landBadge = farm ? LAND_BADGE_COLORS[farm.landType] : LAND_BADGE_COLORS[LAND_TYPE.OWN];
    const hasExtraMeta = Boolean(addressParts.length > 0 || (farm?.landType === LAND_TYPE.OWN && (farm.surveyNo || farm.khataNo)) || farm?.notes);

    return (
        <ScreenWrapper scrollable contentContainerStyle={styles.container}>
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
                    <ArrowLeft size={22} color={COLORS.textPrimary} />
                </Pressable>
                <Text style={styles.headerTitle} numberOfLines={1}>
                    {farm?.name || t("farms.myFarms")}
                </Text>
                <FarmYearSwitcher />
            </View>

            {isLoadingFarm || !farm ? (
                <View style={styles.centerLoader}>
                    <ActivityIndicator size="large" color={COLORS.primary} />
                </View>
            ) : (
                <>
                    {/* Compact Farm Overview Card */}
                    <AppCard style={styles.farmCard}>
                        <View style={styles.farmTopRow}>
                            <View style={styles.iconBox}>
                                <LandPlot size={22} color={COLORS.primary} />
                            </View>

                            <View style={styles.farmTopCopy}>
                                <Text style={styles.farmName} numberOfLines={2}>
                                    {farm.name}
                                </Text>
                                <View style={styles.badgesRow}>
                                    <View style={[styles.typePill, { backgroundColor: landBadge.bg }]}>
                                        <Text style={[styles.typePillText, { color: landBadge.text }]}>{t(`farms.landTypes.${farm.landType}`)}</Text>
                                    </View>
                                    <View style={styles.areaPillBadge}>
                                        <Text style={styles.areaLabel}>
                                            {Number(farm.areaValue)} {t(`farms.areaUnits.${farm.areaUnit}`)}
                                        </Text>
                                    </View>
                                </View>
                            </View>
                        </View>

                        <View style={styles.farmActionPills}>
                            <Pressable
                                onPress={() =>
                                    router.push({
                                        pathname: ROUTES.FARMING_FARM_FORM,
                                        params: { id: farm.id },
                                    })
                                }
                                style={styles.editPill}
                                hitSlop={6}
                            >
                                <Pencil size={14} color={COLORS.primary} />
                                <Text style={styles.editPillText}>{t("profile.editBtn")}</Text>
                            </Pressable>
                            <Pressable onPress={confirmDeleteFarm} disabled={deleteFarmMutation.isPending} style={styles.deletePill} hitSlop={6}>
                                <Trash2 size={14} color={COLORS.danger} />
                                <Text style={styles.deletePillText}>{t("actions.delete")}</Text>
                            </Pressable>
                        </View>

                        {hasExtraMeta ? (
                            <View style={styles.farmMetaBlock}>
                                {addressParts.length > 0 ? (
                                    <View style={styles.detailRow}>
                                        <MapPin size={14} color={COLORS.textSecondary} />
                                        <Text style={styles.detailText}>{addressParts.join(", ")}</Text>
                                    </View>
                                ) : null}

                                {farm.landType === LAND_TYPE.OWN && (farm.surveyNo || farm.khataNo) ? (
                                    <View style={styles.surveyRow}>
                                        {farm.surveyNo ? (
                                            <Text style={styles.surveyTag}>
                                                {t("farms.surveyShort")}: {farm.surveyNo}
                                            </Text>
                                        ) : null}
                                        {farm.khataNo ? (
                                            <Text style={styles.surveyTag}>
                                                {t("farms.khataShort")}: {farm.khataNo}
                                            </Text>
                                        ) : null}
                                    </View>
                                ) : null}

                                {farm.notes ? <Text style={styles.notesText}>{farm.notes}</Text> : null}
                            </View>
                        ) : null}

                        {activeFarmYear?.id ? (
                            isClosedInCurrentYear ? (
                                <View style={styles.closedBanner}>
                                    <View style={styles.closedBannerCopy}>
                                        <Text style={styles.closedBannerTitle}>{t("farms.closedBannerTitle", { year: activeFarmYear.label })}</Text>
                                        <Text style={styles.closedBannerSub}>{t("farms.closedBannerSub")}</Text>
                                    </View>
                                    <AppButton
                                        title={t("farms.reopenForYearBtn")}
                                        variant="outline"
                                        icon={<RotateCcw size={15} color={COLORS.primary} />}
                                        onPress={() => yearStatusMutation.mutate(false)}
                                        loading={yearStatusMutation.isPending}
                                    />
                                </View>
                            ) : (
                                <View style={styles.yearStatusStrip}>
                                    <View style={styles.yearStatusLeft}>
                                        <CheckCircle2 size={14} color={COLORS.success} />
                                        <Text style={styles.yearStatusText}>{t("farms.openForYearStatus", { year: activeFarmYear.label })}</Text>
                                    </View>
                                    <Pressable onPress={confirmCloseForYear} disabled={yearStatusMutation.isPending} style={styles.closeMiniBtn} hitSlop={6}>
                                        <Archive size={13} color={COLORS.textSecondary} />
                                        <Text style={styles.closeMiniBtnText}>{t("farms.closeShortBtn")}</Text>
                                    </Pressable>
                                </View>
                            )
                        ) : null}
                    </AppCard>

                    {/* 2 Clean Tabs: Partners / Contacts vs Crops */}
                    <View style={styles.tabsTrack}>
                        <Pressable onPress={() => setActiveTab("MEMBERS")} style={[styles.tabPill, activeTab === "MEMBERS" && styles.tabPillActive]}>
                            <Users size={15} color={activeTab === "MEMBERS" ? COLORS.primary : COLORS.textSecondary} />
                            <Text style={[styles.tabText, activeTab === "MEMBERS" && styles.tabTextActive]} numberOfLines={1}>
                                {t("farms.tabMembers")} ({externalMetas.length})
                            </Text>
                        </Pressable>

                        <Pressable onPress={() => setActiveTab("CROPS")} style={[styles.tabPill, activeTab === "CROPS" && styles.tabPillActive]}>
                            <Sprout size={15} color={activeTab === "CROPS" ? COLORS.primary : COLORS.textSecondary} />
                            <Text style={[styles.tabText, activeTab === "CROPS" && styles.tabTextActive]} numberOfLines={1}>
                                {t("farms.tabCrops")} ({farmCrops.length})
                            </Text>
                        </Pressable>
                    </View>

                    {activeTab === "MEMBERS" ? (
                        <AppCard style={styles.card}>
                            <View style={styles.metaHeader}>
                                <Text style={styles.sectionTitle}>{t("partnerMeta.sectionTitle")}</Text>
                                <Text style={styles.sectionHint}>{t("partnerMeta.sectionHint", { year: activeFarmYear?.label || "-" })}</Text>
                            </View>

                            <View style={styles.ownerSummaryBox}>
                                {ownerSummary.hasSharePartner ? (
                                    <Text style={styles.ownerSummaryText}>
                                        {t("partnerMeta.yourSummaryShares", {
                                            inc: ownerSummary.ownerIncPct,
                                            exp: ownerSummary.ownerExpPct,
                                        })}
                                    </Text>
                                ) : (
                                    <Text style={styles.ownerSummaryText}>{t("partnerMeta.yourSummarySolo")}</Text>
                                )}
                                {ownerSummary.payableRentTotal > 0 ? (
                                    <Text style={styles.ownerRentPayable}>{t("partnerMeta.yourSummaryLeased", { amount: formatRupees(ownerSummary.payableRentTotal) })}</Text>
                                ) : null}
                                {ownerSummary.receivableRentTotal > 0 ? (
                                    <Text style={styles.ownerRentReceivable}>{t("partnerMeta.yourSummaryLeaseOut", { amount: formatRupees(ownerSummary.receivableRentTotal) })}</Text>
                                ) : null}
                            </View>

                            {isLoadingMeta ? (
                                <ActivityIndicator size="small" color={COLORS.primary} style={styles.metaLoader} />
                            ) : externalMetas.length > 0 ? (
                                <View style={styles.metaList}>
                                    {externalMetas.map((meta) => {
                                        const linkedContact = meta.contactId ? contactById.get(meta.contactId) : undefined;
                                        const displayName = linkedContact?.name || meta.memberCode || t(`partnerMeta.memberTypes.${meta.memberType}`);
                                        const catShares = meta.categoryExpenseShares || {};
                                        const excludedInputCats = PARTNER_INPUT_EXPENSE_CATEGORIES.filter((cat) => catShares[cat] === 0);
                                        const activeCatNames =
                                            excludedInputCats.length > 0
                                                ? PARTNER_INPUT_EXPENSE_CATEGORIES.filter((cat) => catShares[cat] !== 0)
                                                      .map((cat) => t(`partnerMeta.expenseCategories.${cat}`))
                                                      .join(", ")
                                                : "";

                                        const roleLabel =
                                            meta.memberType === META_MEMBER_TYPE.TENANT
                                                ? t("partnerMeta.roleOptions.TENANT_OWN")
                                                : meta.memberType === META_MEMBER_TYPE.LANDOWNER
                                                  ? farm.landType === LAND_TYPE.LEASED
                                                      ? t("partnerMeta.roleOptions.LANDOWNER_LEASED")
                                                      : t("partnerMeta.roleOptions.LANDOWNER_SHARECROP")
                                                  : t("partnerMeta.memberTypes.PARTNER");

                                        const isLeaseEntry = meta.metaType === META_RECORD_TYPE.LEASE && Boolean(meta.leaseDetails);
                                        const linkedCropNames = (meta.cropIds ?? [])
                                            .map((cId) => cropNameById.get(cId))
                                            .filter(Boolean)
                                            .join(", ");

                                        return (
                                            <Pressable key={meta.id} onPress={() => handleOpenPartnerModal(meta)} style={styles.metaItem}>
                                                <View style={styles.metaCardTopRow}>
                                                    <View style={styles.metaTitleRow}>
                                                        <Users size={15} color={COLORS.primary} />
                                                        <Text style={styles.metaName} numberOfLines={1}>
                                                            {displayName}
                                                        </Text>
                                                        <View style={styles.rolePill}>
                                                            <Text style={styles.rolePillText}>{roleLabel}</Text>
                                                        </View>
                                                    </View>

                                                    <View style={styles.metaActionsRow}>
                                                        <Pressable onPress={() => handleOpenPartnerModal(meta)} hitSlop={6} style={styles.memberEditBtn}>
                                                            <Edit3 size={14} color={COLORS.primary} />
                                                        </Pressable>
                                                        <Pressable
                                                            onPress={() => {
                                                                Alert.alert(t("partnerMeta.markLeftBtn"), t("partnerMeta.markLeftConfirm", { name: displayName, year: activeFarmYear?.label || "" }), [
                                                                    { text: t("common.no"), style: "cancel" },
                                                                    {
                                                                        text: t("common.yes"),
                                                                        style: "destructive",
                                                                        onPress: () => markLeftMutation.mutate(meta.id),
                                                                    },
                                                                ]);
                                                            }}
                                                            hitSlop={6}
                                                            style={styles.memberRemoveBtn}
                                                        >
                                                            <UserMinus size={14} color={COLORS.danger} />
                                                        </Pressable>
                                                    </View>
                                                </View>

                                                <View style={styles.metaTagsRow}>
                                                    {meta.allocatedAreaValue ? (
                                                        <View style={styles.areaPill}>
                                                            <Text style={styles.areaPillText}>
                                                                {t("partnerMeta.partialAreaTag", {
                                                                    area: Number(meta.allocatedAreaValue),
                                                                    total: Number(farm.areaValue),
                                                                    unit: t(`farms.areaUnits.${farm.areaUnit}`),
                                                                })}
                                                            </Text>
                                                        </View>
                                                    ) : null}
                                                    {isLeaseEntry && meta.leaseDetails ? (
                                                        <Text style={styles.metaTagText}>
                                                            {meta.memberType === META_MEMBER_TYPE.TENANT
                                                                ? t("partnerMeta.rentReceivableTag", { amount: formatRupees(meta.leaseDetails.yearlyRent) })
                                                                : t("partnerMeta.rentPayableTag", { amount: formatRupees(meta.leaseDetails.yearlyRent) })}
                                                        </Text>
                                                    ) : (
                                                        <>
                                                            <Text style={styles.metaTagText}>{t("partnerMeta.incomeShareTag", { pct: meta.incomeSharePct })}</Text>
                                                            <Text style={styles.metaTagText}>{t("partnerMeta.expenseShareTag", { pct: meta.expenseSharePct })}</Text>
                                                            {catShares[EXPENSE_CATEGORY.LABOUR] === 0 ? <Text style={styles.metaTagRule}>{t("partnerMeta.labourExcludedTag")}</Text> : null}
                                                            {catShares[EXPENSE_CATEGORY.LABOUR] === 100 ? <Text style={styles.metaTagRule}>{t("partnerMeta.labourFullTag")}</Text> : null}
                                                            {Number(catShares[EXPENSE_CATEGORY.LAND_RENT] ?? 0) > 0 ? (
                                                                <Text style={styles.metaTagRule}>{t("partnerMeta.rentSharedTag", { pct: catShares[EXPENSE_CATEGORY.LAND_RENT] })}</Text>
                                                            ) : null}
                                                        </>
                                                    )}
                                                </View>

                                                {linkedCropNames ? <Text style={styles.metaSubRule}>{linkedCropNames}</Text> : null}
                                                {activeCatNames ? <Text style={styles.metaSubRule}>{t("partnerMeta.selectedCatsTag", { list: activeCatNames })}</Text> : null}
                                            </Pressable>
                                        );
                                    })}
                                </View>
                            ) : (
                                <Text style={styles.emptyMetaText}>{t("partnerMeta.empty")}</Text>
                            )}

                            {externalMetas.length === 0 && prevYearExternalMetas.length > 0 && previousFarmYear && activeFarmYear?.id ? (
                                <AppButton
                                    title={t("partnerMeta.copyPrevYearBtn", { prevYear: previousFarmYear.label })}
                                    icon={<RotateCcw size={16} color={COLORS.textOnPrimary} />}
                                    onPress={() => copyPrevYearMutation.mutate()}
                                    loading={copyPrevYearMutation.isPending}
                                    style={styles.addMetaBtn}
                                />
                            ) : null}

                            <AppButton
                                title={t("partnerMeta.addBtn")}
                                variant="outline"
                                icon={<Plus size={18} color={COLORS.primary} />}
                                onPress={() => handleOpenPartnerModal(null)}
                                style={styles.addMetaBtn}
                            />
                        </AppCard>
                    ) : (
                        <AppCard style={styles.card}>
                            <View style={styles.metaHeader}>
                                <Text style={styles.sectionTitle}>{t("crops.farmCropsTitle")}</Text>
                                <Text style={styles.sectionHint}>{t("home.activeYear", { label: activeFarmYear?.label || "-" })}</Text>
                            </View>

                            {isLoadingCrops ? (
                                <ActivityIndicator size="small" color={COLORS.primary} style={styles.metaLoader} />
                            ) : farmCrops.length > 0 ? (
                                <View style={styles.metaList}>
                                    {farmCrops.map((crop) => {
                                        const statusPalette = CROP_STATUS_PALETTE[crop.status] || CROP_STATUS_PALETTE[CROP_STATUS.ACTIVE];
                                        const displaySeasons = crop.seasons && crop.seasons.length > 0 ? crop.seasons : [crop.seasonType];
                                        const areaText = crop.areaValue ? `${Number(crop.areaValue)} ${t(`farms.areaUnits.${crop.areaUnit}`)}` : null;

                                        return (
                                            <Pressable
                                                key={crop.id}
                                                onPress={() =>
                                                    router.push({
                                                        pathname: ROUTES.FARMING_CROP_FORM,
                                                        params: { id: crop.id },
                                                    })
                                                }
                                                style={styles.metaItem}
                                            >
                                                <View style={styles.metaCardTopRow}>
                                                    <View style={styles.metaTitleRow}>
                                                        <View style={[styles.cropMiniIcon, { backgroundColor: statusPalette.bg }]}>
                                                            <Sprout size={14} color={statusPalette.text} />
                                                        </View>
                                                        <Text style={styles.metaName} numberOfLines={1}>
                                                            {crop.cropName}
                                                            {crop.variety ? ` (${crop.variety})` : ""}
                                                        </Text>
                                                        <View style={[styles.cropStatusPill, { backgroundColor: statusPalette.bg }]}>
                                                            <Text style={[styles.cropStatusText, { color: statusPalette.text }]}>{t(`crops.statuses.${crop.status}`)}</Text>
                                                        </View>
                                                    </View>

                                                    <View style={styles.metaActionsRow}>
                                                        <Pressable
                                                            onPress={() =>
                                                                router.push({
                                                                    pathname: ROUTES.FARMING_CROP_FORM,
                                                                    params: { id: crop.id },
                                                                })
                                                            }
                                                            hitSlop={6}
                                                            style={styles.memberEditBtn}
                                                        >
                                                            <Edit3 size={14} color={COLORS.primary} />
                                                        </Pressable>
                                                        <Pressable onPress={() => confirmDeleteCrop(crop)} disabled={deleteCropMutation.isPending} hitSlop={6} style={styles.memberRemoveBtn}>
                                                            <Trash2 size={14} color={COLORS.danger} />
                                                        </Pressable>
                                                    </View>
                                                </View>

                                                <View style={styles.metaTagsRow}>
                                                    {displaySeasons.map((seasonKey) => {
                                                        const sPalette = SEASON_PALETTE[seasonKey] || SEASON_PALETTE[SEASON_TYPE.KHARIF];
                                                        return (
                                                            <View key={seasonKey} style={[styles.seasonMiniPill, { backgroundColor: sPalette.bg }]}>
                                                                <Text style={[styles.seasonMiniText, { color: sPalette.text }]}>{t(`crops.seasons.${seasonKey}`)}</Text>
                                                            </View>
                                                        );
                                                    })}
                                                    {areaText ? (
                                                        <View style={styles.areaPill}>
                                                            <Text style={styles.areaPillText}>{areaText}</Text>
                                                        </View>
                                                    ) : null}
                                                    {crop.isIntercrop ? (
                                                        <View style={styles.rolePill}>
                                                            <Text style={styles.rolePillText}>
                                                                {crop.parentCrop?.cropName ? t("crops.intercropWith", { name: crop.parentCrop.cropName }) : t("crops.intercropBadge")}
                                                            </Text>
                                                        </View>
                                                    ) : null}
                                                </View>

                                                {crop.sowingDate ? (
                                                    <View style={styles.cropDateRow}>
                                                        <Calendar size={12} color={COLORS.textSecondary} />
                                                        <Text style={styles.metaSubRule}>{formatDisplayDate(crop.sowingDate)}</Text>
                                                    </View>
                                                ) : null}
                                            </Pressable>
                                        );
                                    })}
                                </View>
                            ) : (
                                <Text style={styles.emptyMetaText}>{t("crops.farmCropsEmpty", { year: activeFarmYear?.label || "-" })}</Text>
                            )}

                            <AppButton
                                title={t("crops.addToFarm")}
                                variant="outline"
                                icon={<Plus size={18} color={COLORS.primary} />}
                                onPress={() => {
                                    if (!activeFarmYear?.id) {
                                        showErrorToast(t("crops.needYearFirst"));
                                        return;
                                    }
                                    router.push({
                                        pathname: ROUTES.FARMING_CROP_FORM,
                                        params: { defaultFarmId: farm.id },
                                    });
                                }}
                                style={styles.addMetaBtn}
                            />
                        </AppCard>
                    )}

                    {activeFarmYear?.id ? (
                        <PartnerMetaModal
                            visible={partnerModalVisible}
                            onClose={() => {
                                setPartnerModalVisible(false);
                                setEditingMeta(null);
                            }}
                            farmId={farm.id}
                            farmYearId={activeFarmYear.id}
                            farmLandType={farm.landType}
                            farmAreaValue={Number(farm.areaValue)}
                            farmAreaUnit={farm.areaUnit}
                            farmCrops={farmCrops}
                            contacts={contacts}
                            existingMetas={metaList}
                            editingMeta={editingMeta}
                        />
                    ) : null}
                </>
            )}
        </ScreenWrapper>
    );
}

const styles = StyleSheet.create({
    container: {
        paddingBottom: SPACING.xxl,
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        paddingTop: SPACING.md,
        paddingBottom: SPACING.sm + 2,
        gap: SPACING.sm,
        marginBottom: SPACING.md,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.border,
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
    headerTitle: {
        flex: 1,
        fontSize: FONT_SIZES.lg,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    centerLoader: {
        paddingVertical: SPACING.xxl,
        alignItems: "center",
    },
    farmCard: {
        marginBottom: SPACING.md,
        padding: SPACING.md,
    },
    farmTopRow: {
        flexDirection: "row",
        alignItems: "flex-start",
        gap: SPACING.sm + 2,
    },
    iconBox: {
        width: 44,
        height: 44,
        borderRadius: RADIUS.md,
        backgroundColor: COLORS.primaryTint,
        alignItems: "center",
        justifyContent: "center",
    },
    farmTopCopy: {
        flex: 1,
        gap: SPACING.xs,
    },
    farmName: {
        fontSize: FONT_SIZES.lg,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    badgesRow: {
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: SPACING.xs + 2,
    },
    typePill: {
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 2,
    },
    typePillText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
    },
    areaPillBadge: {
        backgroundColor: COLORS.surfaceMuted,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 2,
    },
    areaLabel: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    farmActionPills: {
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: SPACING.sm,
        marginTop: SPACING.sm + 2,
    },
    editPill: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        minWidth: 124,
        backgroundColor: COLORS.primaryTint,
        borderWidth: 1,
        borderColor: COLORS.primary,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.lg,
        paddingVertical: 7,
    },
    editPillText: {
        fontSize: FONT_SIZES.xs + 1,
        fontWeight: "700",
        color: COLORS.primary,
    },
    deletePill: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        minWidth: 124,
        backgroundColor: COLORS.dangerTint,
        borderWidth: 1,
        borderColor: COLORS.danger,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.lg,
        paddingVertical: 7,
    },
    deletePillText: {
        fontSize: FONT_SIZES.xs + 1,
        fontWeight: "700",
        color: COLORS.danger,
    },
    farmMetaBlock: {
        marginTop: SPACING.sm + 2,
        paddingTop: SPACING.sm + 2,
        borderTopWidth: 1,
        borderTopColor: COLORS.surfaceMuted,
        gap: SPACING.xs + 2,
    },
    detailRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.xs,
    },
    detailText: {
        fontSize: FONT_SIZES.xs + 1,
        color: COLORS.textSecondary,
        fontWeight: "500",
        flex: 1,
    },
    surveyRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: SPACING.xs + 2,
    },
    surveyTag: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "600",
        color: COLORS.textSecondary,
        backgroundColor: COLORS.surfaceMuted,
        paddingHorizontal: SPACING.sm,
        paddingVertical: 3,
        borderRadius: RADIUS.sm,
    },
    notesText: {
        fontSize: FONT_SIZES.xs + 1,
        color: COLORS.textSecondary,
        lineHeight: 18,
    },
    yearStatusStrip: {
        marginTop: SPACING.sm + 2,
        paddingTop: SPACING.sm + 2,
        borderTopWidth: 1,
        borderTopColor: COLORS.surfaceMuted,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: SPACING.sm,
    },
    yearStatusLeft: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        flex: 1,
    },
    yearStatusText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.success,
    },
    closeMiniBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: COLORS.surfaceMuted,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 4,
    },
    closeMiniBtnText: {
        fontSize: 11,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    closedBanner: {
        marginTop: SPACING.md,
        backgroundColor: COLORS.warningTint,
        borderRadius: RADIUS.md,
        padding: SPACING.md,
        gap: SPACING.sm,
    },
    closedBannerCopy: {
        gap: 3,
    },
    closedBannerTitle: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "800",
        color: COLORS.warning,
    },
    closedBannerSub: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        lineHeight: 17,
    },
    tabsTrack: {
        flexDirection: "row",
        backgroundColor: COLORS.surfaceMuted,
        borderRadius: RADIUS.md,
        padding: 4,
        gap: 4,
        marginBottom: SPACING.md,
    },
    tabPill: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        paddingVertical: 9,
        paddingHorizontal: SPACING.xs,
        borderRadius: RADIUS.sm,
    },
    tabPillActive: {
        backgroundColor: COLORS.surface,
        elevation: 1,
    },
    tabText: {
        fontSize: FONT_SIZES.xs + 1,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    tabTextActive: {
        color: COLORS.primary,
    },
    card: {
        marginBottom: SPACING.lg,
    },
    metaHeader: {
        marginBottom: SPACING.md,
        gap: 2,
    },
    ownerSummaryBox: {
        backgroundColor: COLORS.primaryTint,
        borderRadius: RADIUS.md,
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.sm + 2,
        marginBottom: SPACING.md,
        gap: 3,
    },
    ownerSummaryText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.primary,
    },
    ownerRentPayable: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.warning,
    },
    ownerRentReceivable: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.success,
    },
    areaPill: {
        backgroundColor: COLORS.primaryTint,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.sm,
        paddingVertical: 1,
    },
    areaPillText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.primary,
    },
    sectionTitle: {
        fontSize: FONT_SIZES.md + 1,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    sectionHint: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
    },
    metaLoader: {
        marginVertical: SPACING.md,
    },
    metaList: {
        gap: SPACING.sm,
        marginBottom: SPACING.md,
    },
    metaItem: {
        backgroundColor: COLORS.background,
        borderRadius: RADIUS.md,
        borderWidth: 1,
        borderColor: COLORS.border,
        padding: SPACING.md,
        gap: SPACING.xs + 2,
    },
    metaCardTopRow: {
        flexDirection: "row",
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: SPACING.sm,
    },
    metaTitleRow: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: SPACING.xs + 2,
    },
    metaName: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.textPrimary,
        flexShrink: 1,
    },
    rolePill: {
        backgroundColor: COLORS.accentTint,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.sm,
        paddingVertical: 1,
    },
    rolePillText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.warning,
    },
    metaTagsRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        gap: SPACING.xs + 2,
    },
    metaTagText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    metaTagRule: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.primary,
    },
    metaSubRule: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
    },
    metaActionsRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.xs,
    },
    memberEditBtn: {
        width: 30,
        height: 30,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.primaryTint,
        alignItems: "center",
        justifyContent: "center",
    },
    memberRemoveBtn: {
        width: 30,
        height: 30,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.dangerTint,
        alignItems: "center",
        justifyContent: "center",
    },
    cropMiniIcon: {
        width: 26,
        height: 26,
        borderRadius: RADIUS.sm,
        alignItems: "center",
        justifyContent: "center",
    },
    cropStatusPill: {
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.sm,
        paddingVertical: 2,
    },
    cropStatusText: {
        fontSize: 11,
        fontWeight: "700",
    },
    seasonMiniPill: {
        borderRadius: RADIUS.sm,
        paddingHorizontal: SPACING.sm,
        paddingVertical: 2,
    },
    seasonMiniText: {
        fontSize: 11,
        fontWeight: "700",
    },
    cropDateRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
    },
    emptyMetaText: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.textSecondary,
        marginBottom: SPACING.md,
    },
    addMetaBtn: {
        marginTop: SPACING.xs,
    },
});
