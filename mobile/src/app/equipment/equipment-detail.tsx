import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, Edit3, Plus, Trash2, UserCheck, Users, Wallet } from "lucide-react-native";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { AppButton, AppCard, ScreenWrapper } from "@/components/ui";
import { COLORS, COMMON_STATUS, DRIVER_FEE_TYPE, EQUIPMENT_META_TYPE, FONT_SIZES, RADIUS, ROUTES, SPACING, TOUCH_TARGET } from "@/constants";
import { EquipmentMetaModal } from "@/modules/equipment/EquipmentMetaModal";
import { contactService, equipmentReportService, equipmentService, userEquipmentMetaService } from "@/services";
import { showErrorToast, showSuccessToast } from "@/store";
import type { IContact, IUserEquipmentMeta } from "@/types";
import { extractApiErrorMessage, formatRupees } from "@/utils";

type TMetaTab = EQUIPMENT_META_TYPE.RATE_CARD | EQUIPMENT_META_TYPE.DRIVER | EQUIPMENT_META_TYPE.PARTNER;

export default function EquipmentDetailScreen() {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const { id } = useLocalSearchParams<{ id: string }>();

    const [activeTab, setActiveTab] = useState<TMetaTab>(EQUIPMENT_META_TYPE.RATE_CARD);
    const [metaModalOpen, setMetaModalOpen] = useState(false);
    const [editingMeta, setEditingMeta] = useState<IUserEquipmentMeta | null>(null);

    const { data: equipment, isLoading } = useQuery({
        queryKey: ["equipment", id],
        queryFn: () => equipmentService.getById(id),
        enabled: Boolean(id),
    });

    const { data: report } = useQuery({
        queryKey: ["equipmentReport", "byEquipment", id],
        queryFn: () => equipmentReportService.getByEquipment({ equipmentId: id }),
        enabled: Boolean(id),
    });

    const { data: metas = [] } = useQuery({
        queryKey: ["userEquipmentMetas", id],
        queryFn: () => userEquipmentMetaService.getAll({ equipmentId: id }),
        enabled: Boolean(id),
    });

    const { data: contacts = [] } = useQuery({
        queryKey: ["contacts"],
        queryFn: () => contactService.getAll(),
    });

    const contactById = useMemo(() => {
        const map = new Map<string, IContact>();
        for (const c of contacts) {
            map.set(c.id, c);
        }
        return map;
    }, [contacts]);

    const stats = useMemo(() => report?.items.find((item) => item.equipmentId === id) ?? report?.items[0], [report, id]);

    const rateMetas = useMemo(() => metas.filter((m) => m.metaType === EQUIPMENT_META_TYPE.RATE_CARD), [metas]);
    const driverMetas = useMemo(() => metas.filter((m) => m.metaType === EQUIPMENT_META_TYPE.DRIVER), [metas]);
    const partnerMetas = useMemo(() => metas.filter((m) => m.metaType === EQUIPMENT_META_TYPE.PARTNER), [metas]);

    const deleteEquipmentMutation = useMutation({
        mutationFn: () => equipmentService.remove(id),
        onSuccess: async () => {
            await Promise.all([queryClient.invalidateQueries({ queryKey: ["equipments"] }), queryClient.invalidateQueries({ queryKey: ["equipmentReport"] })]);
            showSuccessToast(t("common.deleted"));
            router.back();
        },
        onError: (error) => {
            showErrorToast(extractApiErrorMessage(error));
        },
    });

    const deleteMetaMutation = useMutation({
        mutationFn: (metaId: string) => userEquipmentMetaService.remove(metaId),
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["userEquipmentMetas", id] }),
                queryClient.invalidateQueries({ queryKey: ["userEquipmentContext", id] }),
                queryClient.invalidateQueries({ queryKey: ["equipmentReport"] }),
            ]);
            showSuccessToast(t("common.deleted"));
        },
        onError: (error) => {
            showErrorToast(extractApiErrorMessage(error));
        },
    });

    const handleDeleteEquipment = () => {
        Alert.alert(t("actions.delete"), t("equipment.deleteEquipmentConfirm", { name: equipment?.name || "" }), [
            { text: t("common.no"), style: "cancel" },
            { text: t("common.yes"), style: "destructive", onPress: () => deleteEquipmentMutation.mutate() },
        ]);
    };

    const handleDeleteMeta = (metaId: string) => {
        Alert.alert(t("actions.delete"), t("equipment.deleteMetaConfirm"), [
            { text: t("common.no"), style: "cancel" },
            { text: t("common.yes"), style: "destructive", onPress: () => deleteMetaMutation.mutate(metaId) },
        ]);
    };

    const openAddMetaModal = () => {
        setEditingMeta(null);
        setMetaModalOpen(true);
    };

    const openEditMetaModal = (meta: IUserEquipmentMeta) => {
        setEditingMeta(meta);
        setMetaModalOpen(true);
    };

    const formatDriverFeeSummary = (meta: IUserEquipmentMeta) => {
        const feeLabel = t(`equipment.driverFeeTypes.${meta.driverFeeType}`);
        if (meta.driverFeeType === DRIVER_FEE_TYPE.NONE) {
            return feeLabel;
        }
        if (meta.driverFeeType === DRIVER_FEE_TYPE.PERCENT) {
            return `${feeLabel}: ${Number(meta.driverFeeValue || 0)}%`;
        }
        return `${feeLabel}: ${formatRupees(meta.driverFeeValue || 0)}`;
    };

    const activeTabList = activeTab === EQUIPMENT_META_TYPE.RATE_CARD ? rateMetas : activeTab === EQUIPMENT_META_TYPE.DRIVER ? driverMetas : partnerMetas;
    const isProfit = (stats?.netProfit ?? 0) >= 0;

    return (
        <ScreenWrapper padded={false}>
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
                    <ArrowLeft size={22} color={COLORS.textPrimary} />
                </Pressable>
                <View style={styles.headerTitleCol}>
                    <Text style={styles.headerTitle} numberOfLines={1}>
                        {equipment?.name || t("equipment.detailTitle")}
                    </Text>
                    {equipment ? (
                        <Text style={styles.headerSub} numberOfLines={1}>
                            {t(`equipment.categories.${equipment.category}`)}
                            {equipment.brandModel ? ` • ${equipment.brandModel}` : ""}
                            {equipment.status !== COMMON_STATUS.ACTIVE ? ` • ${t("equipment.inactiveStatus")}` : ""}
                        </Text>
                    ) : null}
                </View>
                {equipment ? (
                    <View style={styles.headerActions}>
                        <Pressable onPress={() => router.push({ pathname: ROUTES.EQUIPMENT_FORM, params: { id: equipment.id } })} style={styles.headerIconBtn} hitSlop={6}>
                            <Edit3 size={18} color={COLORS.equipmentPrimary} />
                        </Pressable>
                        <Pressable onPress={handleDeleteEquipment} style={[styles.headerIconBtn, styles.headerDeleteBtn]} disabled={deleteEquipmentMutation.isPending} hitSlop={6}>
                            <Trash2 size={18} color={COLORS.danger} />
                        </Pressable>
                    </View>
                ) : null}
            </View>

            {isLoading || !equipment ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={COLORS.equipmentPrimary} />
                </View>
            ) : (
                <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
                    <AppCard style={styles.pnlCard}>
                        <View style={styles.pnlHeaderRow}>
                            <Text style={styles.pnlTitle}>{t("equipment.netSummaryCardTitle")}</Text>
                            <Text style={styles.hoursChip}>
                                {t("equipment.rentalsCountLabel", { count: stats?.rentalsCount ?? 0 })}
                                {stats && stats.totalHoursWorked > 0 ? ` • ${t("equipment.hoursWorked", { hours: stats.totalHoursWorked })}` : ""}
                            </Text>
                        </View>

                        <View style={styles.pnlGrid}>
                            <View style={styles.pnlCell}>
                                <Text style={styles.pnlCellLabel}>{t("equipment.grossIncome")}</Text>
                                <Text style={[styles.pnlCellVal, { color: COLORS.success }]}>{formatRupees(stats?.grossIncome ?? 0)}</Text>
                            </View>
                            <View style={styles.pnlCell}>
                                <Text style={styles.pnlCellLabel}>{t("equipment.runningExpense")}</Text>
                                <Text style={[styles.pnlCellVal, { color: COLORS.danger }]}>{formatRupees(stats?.runningExpense ?? 0)}</Text>
                            </View>
                            <View style={styles.pnlCell}>
                                <Text style={styles.pnlCellLabel}>{t("equipment.driverCost")}</Text>
                                <Text style={[styles.pnlCellVal, { color: COLORS.warning }]}>{formatRupees(stats?.driverCost ?? 0)}</Text>
                            </View>
                            <View style={styles.pnlCell}>
                                <Text style={styles.pnlCellLabel}>{isProfit ? t("equipment.netProfitLabel") : t("equipment.netLossLabel")}</Text>
                                <Text style={[styles.pnlCellVal, { color: isProfit ? COLORS.equipmentPrimary : COLORS.danger }]}>
                                    {formatRupees(isProfit ? (stats?.netProfit ?? 0) : Math.abs(stats?.netProfit ?? 0))}
                                </Text>
                            </View>
                        </View>

                        {stats && stats.attachedTripsCount > 0 ? <Text style={styles.attachedHint}>{t("equipment.attachedTripsHint", { count: stats.attachedTripsCount })}</Text> : null}

                        <View style={styles.quickLinksRow}>
                            <Pressable onPress={() => router.push({ pathname: ROUTES.EQUIPMENT_RENTALS, params: { equipmentId: equipment.id } })} style={styles.quickLinkPill}>
                                <Text style={styles.quickLinkText}>{t("equipment.rentalsTitle")}</Text>
                            </Pressable>
                            <Pressable onPress={() => router.push({ pathname: ROUTES.EQUIPMENT_EXPENSES, params: { equipmentId: equipment.id } })} style={styles.quickLinkPill}>
                                <Text style={styles.quickLinkText}>{t("equipment.expensesTitle")}</Text>
                            </Pressable>
                        </View>
                    </AppCard>

                    <View style={styles.tabsBar}>
                        <Pressable onPress={() => setActiveTab(EQUIPMENT_META_TYPE.RATE_CARD)} style={[styles.tabBtn, activeTab === EQUIPMENT_META_TYPE.RATE_CARD && styles.tabBtnActive]}>
                            <Wallet size={14} color={activeTab === EQUIPMENT_META_TYPE.RATE_CARD ? COLORS.textOnPrimary : COLORS.textSecondary} />
                            <Text style={[styles.tabText, activeTab === EQUIPMENT_META_TYPE.RATE_CARD && styles.tabTextActive]} numberOfLines={1}>
                                {t("equipment.metaTypes.RATE_CARD")} ({rateMetas.length})
                            </Text>
                        </Pressable>

                        <Pressable onPress={() => setActiveTab(EQUIPMENT_META_TYPE.DRIVER)} style={[styles.tabBtn, activeTab === EQUIPMENT_META_TYPE.DRIVER && styles.tabBtnActive]}>
                            <UserCheck size={14} color={activeTab === EQUIPMENT_META_TYPE.DRIVER ? COLORS.textOnPrimary : COLORS.textSecondary} />
                            <Text style={[styles.tabText, activeTab === EQUIPMENT_META_TYPE.DRIVER && styles.tabTextActive]} numberOfLines={1}>
                                {t("equipment.metaTypes.DRIVER")} ({driverMetas.length})
                            </Text>
                        </Pressable>

                        <Pressable onPress={() => setActiveTab(EQUIPMENT_META_TYPE.PARTNER)} style={[styles.tabBtn, activeTab === EQUIPMENT_META_TYPE.PARTNER && styles.tabBtnActive]}>
                            <Users size={14} color={activeTab === EQUIPMENT_META_TYPE.PARTNER ? COLORS.textOnPrimary : COLORS.textSecondary} />
                            <Text style={[styles.tabText, activeTab === EQUIPMENT_META_TYPE.PARTNER && styles.tabTextActive]} numberOfLines={1}>
                                {t("equipment.metaTypes.PARTNER")} ({partnerMetas.length})
                            </Text>
                        </Pressable>
                    </View>

                    <AppButton
                        title={
                            activeTab === EQUIPMENT_META_TYPE.RATE_CARD
                                ? t("equipment.addRateCardBtn")
                                : activeTab === EQUIPMENT_META_TYPE.DRIVER
                                  ? t("equipment.addDriverBtn")
                                  : t("equipment.addPartnerBtn")
                        }
                        onPress={openAddMetaModal}
                        variant="outline"
                        primaryColor={COLORS.equipmentPrimary}
                        icon={<Plus size={18} color={COLORS.equipmentPrimary} />}
                    />

                    {activeTabList.length === 0 ? (
                        <AppCard style={styles.emptyCard}>
                            <Text style={styles.emptyText}>
                                {activeTab === EQUIPMENT_META_TYPE.RATE_CARD
                                    ? t("equipment.noRateCardsHint")
                                    : activeTab === EQUIPMENT_META_TYPE.DRIVER
                                      ? t("equipment.noDriversHint")
                                      : t("equipment.noPartnersHint")}
                            </Text>
                        </AppCard>
                    ) : (
                        activeTabList.map((meta) => {
                            const contact = meta.contactId ? contactById.get(meta.contactId) : undefined;
                            return (
                                <AppCard key={meta.id} style={styles.metaCard}>
                                    <View style={styles.metaTopRow}>
                                        <View style={styles.metaInfoCol}>
                                            <View style={styles.metaTitleRow}>
                                                <Text style={styles.metaTitle} numberOfLines={1}>
                                                    {meta.metaType === EQUIPMENT_META_TYPE.RATE_CARD
                                                        ? `${meta.billingUnit ? t(`equipment.billingUnits.${meta.billingUnit}`) : ""} • ${formatRupees(meta.defaultRate || 0)}`
                                                        : contact?.name || t("contacts.unnamed")}
                                                </Text>
                                                {meta.isPrimary ? (
                                                    <View style={styles.primaryBadge}>
                                                        <Text style={styles.primaryBadgeText}>{t("equipment.primaryTag")}</Text>
                                                    </View>
                                                ) : null}
                                            </View>

                                            {meta.metaType === EQUIPMENT_META_TYPE.DRIVER ? (
                                                <Text style={styles.metaSub}>
                                                    {formatDriverFeeSummary(meta)}
                                                    {contact?.phone ? ` • ${contact.phone}` : ""}
                                                </Text>
                                            ) : null}

                                            {meta.metaType === EQUIPMENT_META_TYPE.PARTNER ? (
                                                <Text style={styles.metaSub}>
                                                    {t("equipment.expenseShareLabel")}: {Number(meta.expenseSharePct || 0)}% • {t("equipment.incomeShareLabel")}: {Number(meta.incomeSharePct || 0)}%
                                                </Text>
                                            ) : null}

                                            {meta.notes ? <Text style={styles.metaNotes}>{meta.notes}</Text> : null}
                                        </View>

                                        <View style={styles.metaActionsRow}>
                                            <Pressable onPress={() => openEditMetaModal(meta)} style={styles.metaIconBtn} hitSlop={8}>
                                                <Edit3 size={16} color={COLORS.equipmentPrimary} />
                                            </Pressable>
                                            <Pressable onPress={() => handleDeleteMeta(meta.id)} style={styles.metaIconBtn} hitSlop={8}>
                                                <Trash2 size={16} color={COLORS.danger} />
                                            </Pressable>
                                        </View>
                                    </View>
                                </AppCard>
                            );
                        })
                    )}
                </ScrollView>
            )}

            {equipment ? (
                <EquipmentMetaModal
                    visible={metaModalOpen}
                    onClose={() => {
                        setMetaModalOpen(false);
                        setEditingMeta(null);
                    }}
                    equipmentId={equipment.id}
                    metaType={activeTab}
                    contacts={contacts}
                    editingMeta={editingMeta}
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
    headerTitleCol: {
        flex: 1,
        gap: 1,
    },
    headerTitle: {
        fontSize: FONT_SIZES.lg,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    headerSub: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        fontWeight: "600",
    },
    headerActions: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.xs,
    },
    headerIconBtn: {
        width: 36,
        height: 36,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.equipmentPrimaryTint,
        justifyContent: "center",
        alignItems: "center",
    },
    headerDeleteBtn: {
        backgroundColor: COLORS.dangerTint,
    },
    center: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
    },
    content: {
        padding: SPACING.md,
        paddingBottom: SPACING.xxl,
        gap: SPACING.md,
    },
    pnlCard: {
        padding: SPACING.md,
        gap: SPACING.sm,
    },
    pnlHeaderRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        gap: SPACING.xs,
    },
    pnlTitle: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    hoursChip: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "600",
        color: COLORS.slateTagText,
        backgroundColor: COLORS.slateTagBg,
        paddingHorizontal: SPACING.sm,
        paddingVertical: 3,
        borderRadius: RADIUS.pill,
    },
    pnlGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: SPACING.sm,
    },
    pnlCell: {
        width: "48%",
        backgroundColor: COLORS.surfaceMuted,
        borderRadius: RADIUS.md,
        padding: SPACING.sm,
        gap: 2,
    },
    pnlCellLabel: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        fontWeight: "600",
    },
    pnlCellVal: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
    },
    attachedHint: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        fontWeight: "600",
    },
    quickLinksRow: {
        flexDirection: "row",
        gap: SPACING.sm,
        marginTop: 2,
    },
    quickLinkPill: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: SPACING.sm,
        borderRadius: RADIUS.md,
        borderWidth: 1,
        borderColor: COLORS.border,
        backgroundColor: COLORS.background,
    },
    quickLinkText: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.equipmentPrimary,
    },
    tabsBar: {
        flexDirection: "row",
        backgroundColor: COLORS.surfaceMuted,
        borderRadius: RADIUS.lg,
        padding: 4,
        gap: 4,
    },
    tabBtn: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 4,
        paddingVertical: SPACING.sm,
        borderRadius: RADIUS.md,
    },
    tabBtnActive: {
        backgroundColor: COLORS.equipmentPrimary,
    },
    tabText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    tabTextActive: {
        color: COLORS.textOnPrimary,
    },
    emptyCard: {
        padding: SPACING.lg,
        alignItems: "center",
    },
    emptyText: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.textSecondary,
        textAlign: "center",
        lineHeight: 20,
    },
    metaCard: {
        padding: SPACING.md,
    },
    metaTopRow: {
        flexDirection: "row",
        alignItems: "flex-start",
        gap: SPACING.sm,
    },
    metaInfoCol: {
        flex: 1,
        gap: 3,
    },
    metaTitleRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.xs,
        flexWrap: "wrap",
    },
    metaTitle: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    primaryBadge: {
        backgroundColor: COLORS.equipmentPrimaryTint,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.xs + 2,
        paddingVertical: 2,
    },
    primaryBadgeText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.equipmentPrimary,
    },
    metaSub: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.textSecondary,
    },
    metaNotes: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textMuted,
    },
    metaActionsRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
    },
    metaIconBtn: {
        width: 34,
        height: 34,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.surfaceMuted,
        justifyContent: "center",
        alignItems: "center",
    },
});
