import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { Archive, ArrowLeft, Edit3, LandPlot, MapPin, Plus, RotateCcw, Sprout, Trash2, UserMinus, Users } from "lucide-react-native";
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
    SPACING,
} from "@/constants";
import { CropCard } from "@/modules/farming/CropCard";
import { PartnerMetaModal } from "@/modules/farming/PartnerMetaModal";
import { contactService, cropService, farmService, userFarmMetaService } from "@/services";
import { useAppStore } from "@/store";
import type { IUserFarmMeta } from "@/types";
import { extractApiErrorMessage, formatRupees, getPreviousFarmYear, isFarmClosedInYear } from "@/utils";

export default function FarmDetailScreen() {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const params = useLocalSearchParams<{ id?: string }>();
    const farmId = params.id || "";
    const farmYears = useAppStore((state) => state.farmYears);
    const activeFarmYear = useAppStore((state) => state.activeFarmYear);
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
            Alert.alert(t("common.error"), extractApiErrorMessage(error));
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
            Alert.alert(t("common.error"), extractApiErrorMessage(error));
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
            Alert.alert(t("common.error"), extractApiErrorMessage(error));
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
            Alert.alert(t("common.error"), extractApiErrorMessage(error));
        },
    });

    const confirmDeleteFarm = () => {
        Alert.alert(t("actions.delete"), t("farms.deleteConfirm", { name: farm?.name || "" }), [
            { text: t("common.no"), style: "cancel" },
            { text: t("common.yes"), style: "destructive", onPress: () => deleteFarmMutation.mutate() },
        ]);
    };

    const handleOpenPartnerModal = (metaToEdit?: IUserFarmMeta | null) => {
        if (!activeFarmYear?.id) {
            Alert.alert(t("common.error"), t("partnerMeta.needYearAlert"));
            return;
        }
        setEditingMeta(metaToEdit ?? null);
        setPartnerModalVisible(true);
    };

    const addressParts = [farm?.village, farm?.taluka, farm?.district].filter(Boolean);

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
                    <AppCard style={styles.card}>
                        <View style={styles.farmTop}>
                            <View style={styles.iconBox}>
                                <LandPlot size={26} color={COLORS.primary} />
                            </View>
                            <View style={styles.farmTopCopy}>
                                <Text style={styles.farmName}>{farm.name}</Text>
                                <View style={styles.badgesRow}>
                                    <View style={styles.typePill}>
                                        <Text style={styles.typePillText}>{t(`farms.landTypes.${farm.landType}`)}</Text>
                                    </View>
                                    <Text style={styles.areaLabel}>
                                        {Number(farm.areaValue)} {t(`farms.areaUnits.${farm.areaUnit}`)}
                                    </Text>
                                </View>
                            </View>
                        </View>

                        {addressParts.length > 0 ? (
                            <View style={styles.detailRow}>
                                <MapPin size={14} color={COLORS.textSecondary} />
                                <Text style={styles.detailText}>{addressParts.join(", ")}</Text>
                            </View>
                        ) : null}

                        {farm.landType === LAND_TYPE.OWN && (farm.surveyNo || farm.khataNo) ? (
                            <View style={styles.surveyRow}>
                                {farm.surveyNo ? <Text style={styles.surveyTag}>Survey: {farm.surveyNo}</Text> : null}
                                {farm.khataNo ? <Text style={styles.surveyTag}>Khata: {farm.khataNo}</Text> : null}
                            </View>
                        ) : null}

                        {farm.notes ? <Text style={styles.notesText}>{farm.notes}</Text> : null}

                        <View style={styles.actionBtns}>
                            <AppButton
                                title={t("actions.edit")}
                                variant="outline"
                                icon={<Edit3 size={16} color={COLORS.primary} />}
                                onPress={() =>
                                    router.push({
                                        pathname: ROUTES.FARMING_FARM_FORM,
                                        params: { id: farm.id },
                                    })
                                }
                                style={styles.halfBtn}
                            />
                            <AppButton
                                title={t("actions.delete")}
                                variant="danger"
                                icon={<Trash2 size={16} color={COLORS.textOnPrimary} />}
                                onPress={confirmDeleteFarm}
                                loading={deleteFarmMutation.isPending}
                                style={styles.halfBtn}
                            />
                        </View>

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
                                <AppButton
                                    title={t("farms.closeForYearBtn", { year: activeFarmYear.label })}
                                    variant="outline"
                                    icon={<Archive size={15} color={COLORS.textSecondary} />}
                                    onPress={confirmCloseForYear}
                                    loading={yearStatusMutation.isPending}
                                    style={styles.closeYearBtn}
                                />
                            )
                        ) : null}
                    </AppCard>

                    <AppCard style={styles.card}>
                        <View style={styles.metaHeader}>
                            <View style={styles.metaHeaderCopy}>
                                <Text style={styles.sectionTitle}>{t("partnerMeta.sectionTitle")}</Text>
                                <Text style={styles.sectionHint}>{t("partnerMeta.sectionHint", { year: activeFarmYear?.label || "-" })}</Text>
                            </View>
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
                                        <View key={meta.id} style={styles.metaItem}>
                                            <Pressable onPress={() => handleOpenPartnerModal(meta)} style={styles.metaItemLeft}>
                                                <View style={styles.metaTitleRow}>
                                                    <Users size={15} color={COLORS.primary} />
                                                    <Text style={styles.metaName}>{displayName}</Text>
                                                    <View style={styles.rolePill}>
                                                        <Text style={styles.rolePillText}>{roleLabel}</Text>
                                                    </View>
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
                                                </View>

                                                <View style={styles.metaTagsRow}>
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

                                            <View style={styles.metaActionsRow}>
                                                <Pressable onPress={() => handleOpenPartnerModal(meta)} hitSlop={8} style={styles.removePartnerBtn}>
                                                    <Edit3 size={16} color={COLORS.primary} />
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
                                                    hitSlop={8}
                                                    style={styles.removePartnerBtn}
                                                >
                                                    <UserMinus size={18} color={COLORS.danger} />
                                                </Pressable>
                                            </View>
                                        </View>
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

                    <AppCard style={styles.card}>
                        <View style={styles.metaHeader}>
                            <View style={styles.metaHeaderCopy}>
                                <View style={styles.sectionTitleRow}>
                                    <Sprout size={18} color={COLORS.primary} />
                                    <Text style={styles.sectionTitle}>{t("crops.farmCropsTitle")}</Text>
                                    {farmCrops.length > 0 ? (
                                        <View style={styles.cropCountBadge}>
                                            <Text style={styles.cropCountBadgeText}>
                                                {farmCrops.filter((c) => c.status === CROP_STATUS.ACTIVE).length}/{farmCrops.length}
                                            </Text>
                                        </View>
                                    ) : null}
                                </View>
                                <Text style={styles.sectionHint}>{t("home.activeYear", { label: activeFarmYear?.label || "-" })}</Text>
                            </View>
                        </View>

                        {isLoadingCrops ? (
                            <ActivityIndicator size="small" color={COLORS.primary} style={styles.metaLoader} />
                        ) : farmCrops.length > 0 ? (
                            <View style={styles.farmCropsList}>
                                {farmCrops.map((crop) => (
                                    <CropCard
                                        key={crop.id}
                                        crop={crop}
                                        onPress={() =>
                                            router.push({
                                                pathname: ROUTES.FARMING_CROP_FORM,
                                                params: { id: crop.id },
                                            })
                                        }
                                    />
                                ))}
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
                                    Alert.alert(t("common.error"), t("crops.needYearFirst"));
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
        paddingVertical: SPACING.md,
        gap: SPACING.sm,
        marginBottom: SPACING.xs,
    },
    backBtn: {
        padding: SPACING.xs,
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
    card: {
        marginBottom: SPACING.lg,
    },
    farmTop: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.md,
        marginBottom: SPACING.md,
    },
    iconBox: {
        width: 52,
        height: 52,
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
        fontSize: FONT_SIZES.xl,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    badgesRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
    },
    typePill: {
        backgroundColor: COLORS.primaryTint,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 2,
    },
    typePillText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.primary,
    },
    areaLabel: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    detailRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.xs,
        marginBottom: SPACING.sm,
    },
    detailText: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.textSecondary,
    },
    surveyRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: SPACING.sm,
        marginBottom: SPACING.sm,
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
        fontSize: FONT_SIZES.sm,
        color: COLORS.textSecondary,
        marginBottom: SPACING.sm,
        lineHeight: 20,
    },
    actionBtns: {
        flexDirection: "row",
        gap: SPACING.sm,
        marginTop: SPACING.sm,
    },
    halfBtn: {
        flex: 1,
    },
    closeYearBtn: {
        marginTop: SPACING.sm,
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
    metaHeader: {
        marginBottom: SPACING.md,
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
    metaHeaderCopy: {
        gap: 2,
    },
    sectionTitleRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.xs + 2,
    },
    cropCountBadge: {
        backgroundColor: COLORS.primaryTint,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.sm,
        paddingVertical: 1,
    },
    cropCountBadgeText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.primary,
    },
    farmCropsList: {
        marginBottom: SPACING.xs,
    },
    sectionTitle: {
        fontSize: FONT_SIZES.lg,
        fontWeight: "700",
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
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        backgroundColor: COLORS.background,
        borderRadius: RADIUS.md,
        borderWidth: 1,
        borderColor: COLORS.border,
        padding: SPACING.md,
        gap: SPACING.sm,
    },
    metaItemLeft: {
        flex: 1,
        gap: SPACING.xs,
    },
    metaTitleRow: {
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: SPACING.xs + 2,
    },
    metaName: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.textPrimary,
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
        gap: SPACING.sm,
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
        marginTop: 2,
    },
    metaActionsRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.xs,
    },
    removePartnerBtn: {
        padding: SPACING.xs,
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
