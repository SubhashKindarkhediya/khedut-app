import { useQuery } from "@tanstack/react-query";
import { ChevronDown, LandPlot, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, Modal, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { AppButton, FarmYearSwitcher, ScreenWrapper } from "@/components/ui";
import { COLORS, FONT_SIZES, LAND_TYPE, RADIUS, SEASON_TYPE, SPACING } from "@/constants";
import { CropPnlReportTab } from "@/modules/reports/CropPnlReportTab";
import { ExpenseBreakdownReportTab } from "@/modules/reports/ExpenseBreakdownReportTab";
import { buildCropPnlShareMessage, buildExpenseBreakdownShareMessage, buildPartyLedgerShareMessage } from "@/modules/reports/formatShareReport";
import { PartyLedgerReportTab } from "@/modules/reports/PartyLedgerReportTab";
import { contactService, farmService, reportService } from "@/services";
import { useAppStore } from "@/store";
import { getOpenFarmsForYear } from "@/utils";

type TReportTab = "PNL" | "EXPENSES" | "LEDGER";

const SEASON_FILTERS: Array<"ALL" | SEASON_TYPE> = ["ALL", SEASON_TYPE.KHARIF, SEASON_TYPE.RABI, SEASON_TYPE.SUMMER, SEASON_TYPE.YEARLONG];

const LAND_BADGE_COLORS: Record<LAND_TYPE, { bg: string; text: string }> = {
    [LAND_TYPE.OWN]: { bg: COLORS.successTint, text: COLORS.success },
    [LAND_TYPE.LEASED]: { bg: COLORS.warningTint, text: COLORS.warning },
    [LAND_TYPE.SHARECROP]: { bg: COLORS.mintGreenTint, text: COLORS.mintGreen },
};

export default function ReportsScreen() {
    const { t } = useTranslation();
    const activeFarmYear = useAppStore((state) => state.activeFarmYear);

    const [activeTab, setActiveTab] = useState<TReportTab>("PNL");
    const [selectedFarmId, setSelectedFarmId] = useState<string>("ALL");
    const [draftFarmId, setDraftFarmId] = useState<string>("ALL");
    const [selectedSeason, setSelectedSeason] = useState<"ALL" | SEASON_TYPE>("ALL");
    const [farmModalVisible, setFarmModalVisible] = useState(false);
    const [selectedContactId, setSelectedContactId] = useState<string>("");

    const yearId = activeFarmYear?.id;

    const { data: farms = [] } = useQuery({
        queryKey: ["farms"],
        queryFn: () => farmService.getAll(),
    });

    const { data: contacts = [] } = useQuery({
        queryKey: ["contacts"],
        queryFn: () => contactService.getAll(),
    });

    const openFarms = useMemo(() => getOpenFarmsForYear(farms, yearId), [farms, yearId]);
    const effectiveFarmId = selectedFarmId !== "ALL" && openFarms.some((f) => f.id === selectedFarmId) ? selectedFarmId : "ALL";
    const activeFarmParam = effectiveFarmId !== "ALL" ? effectiveFarmId : undefined;
    const activeSeasonParam = selectedSeason !== "ALL" ? selectedSeason : undefined;

    const pnlQuery = useQuery({
        queryKey: ["reportCropPnl", yearId, activeFarmParam, activeSeasonParam],
        queryFn: () =>
            reportService.getCropProfitLoss({
                ...(yearId ? { farmYearId: yearId } : {}),
                ...(activeFarmParam ? { farmId: activeFarmParam } : {}),
                ...(activeSeasonParam ? { seasonType: activeSeasonParam } : {}),
            }),
        enabled: activeTab === "PNL",
    });

    const breakdownQuery = useQuery({
        queryKey: ["reportExpenseBreakdown", yearId, activeFarmParam, activeSeasonParam],
        queryFn: () =>
            reportService.getExpenseBreakdown({
                ...(yearId ? { farmYearId: yearId } : {}),
                ...(activeFarmParam ? { farmId: activeFarmParam } : {}),
                ...(activeSeasonParam ? { seasonType: activeSeasonParam } : {}),
            }),
        enabled: activeTab === "EXPENSES",
    });

    const ledgerQuery = useQuery({
        queryKey: ["reportPartyLedger", selectedContactId, yearId],
        queryFn: () =>
            reportService.getPartyLedger({
                contactId: selectedContactId,
                ...(yearId ? { farmYearId: yearId } : {}),
            }),
        enabled: activeTab === "LEDGER" && Boolean(selectedContactId),
    });

    const selectedFarmLabel = useMemo(() => {
        if (effectiveFarmId === "ALL") {
            return t("khetiHub.allFarms");
        }
        return openFarms.find((f) => f.id === effectiveFarmId)?.name || t("khetiHub.allFarms");
    }, [effectiveFarmId, openFarms, t]);

    const handleRefresh = () => {
        if (activeTab === "PNL") {
            void pnlQuery.refetch();
        } else if (activeTab === "EXPENSES") {
            void breakdownQuery.refetch();
        } else if (selectedContactId) {
            void ledgerQuery.refetch();
        }
    };

    const isRefreshing = (activeTab === "PNL" && pnlQuery.isRefetching) || (activeTab === "EXPENSES" && breakdownQuery.isRefetching) || (activeTab === "LEDGER" && ledgerQuery.isRefetching);

    const handleShareReport = async () => {
        const yearLabel = activeFarmYear?.label;
        let message = "";

        if (activeTab === "PNL" && pnlQuery.data) {
            message = buildCropPnlShareMessage(t, {
                data: pnlQuery.data,
                yearLabel,
                farmLabel: selectedFarmLabel,
                seasonKey: selectedSeason,
            });
        } else if (activeTab === "EXPENSES" && breakdownQuery.data) {
            message = buildExpenseBreakdownShareMessage(t, {
                data: breakdownQuery.data,
                yearLabel,
                farmLabel: selectedFarmLabel,
                seasonKey: selectedSeason,
            });
        } else if (activeTab === "LEDGER" && ledgerQuery.data) {
            message = buildPartyLedgerShareMessage(t, {
                data: ledgerQuery.data,
                yearLabel,
            });
        }

        if (!message) {
            return;
        }
        await Share.share({ message });
    };

    return (
        <ScreenWrapper padded={false}>
            {/* Header */}
            <View style={styles.header}>
                <Text style={styles.title} numberOfLines={1}>
                    {t("reports.title")}
                </Text>
                <FarmYearSwitcher />
            </View>

            {/* 3 Segmented Report Tabs */}
            <View style={styles.tabsTrack}>
                {(
                    [
                        { key: "PNL", label: t("reports.tabPnl") },
                        { key: "EXPENSES", label: t("reports.tabExpenses") },
                        { key: "LEDGER", label: t("reports.tabLedger") },
                    ] as const
                ).map((tab) => {
                    const isActive = activeTab === tab.key;
                    return (
                        <Pressable key={tab.key} onPress={() => setActiveTab(tab.key)} style={[styles.tabPill, isActive && styles.tabPillActive]}>
                            <Text style={[styles.tabText, isActive && styles.tabTextActive]} numberOfLines={1}>
                                {tab.label}
                            </Text>
                        </Pressable>
                    );
                })}
            </View>

            {/* Farm & Season Filters for PNL and EXPENSES tabs */}
            {activeTab !== "LEDGER" ? (
                <View style={styles.filterBlock}>
                    <Pressable
                        onPress={() => {
                            setDraftFarmId(effectiveFarmId);
                            setFarmModalVisible(true);
                        }}
                        style={styles.farmTrigger}
                    >
                        <LandPlot size={16} color={COLORS.primary} />
                        <Text style={styles.farmTriggerText} numberOfLines={1}>
                            {t("khetiHub.farmFilterLabel")}: {selectedFarmLabel}
                        </Text>
                        <ChevronDown size={16} color={COLORS.textSecondary} />
                    </Pressable>

                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.seasonRow}>
                        {SEASON_FILTERS.map((seasonKey) => {
                            const isActive = selectedSeason === seasonKey;
                            return (
                                <Pressable key={seasonKey} onPress={() => setSelectedSeason(seasonKey)} style={[styles.seasonChip, isActive && styles.seasonChipActive]}>
                                    <Text style={[styles.seasonChipText, isActive && styles.seasonChipTextActive]}>{t(`crops.seasons.${seasonKey}`)}</Text>
                                </Pressable>
                            );
                        })}
                    </ScrollView>
                </View>
            ) : null}

            <ScrollView
                style={styles.scrollBody}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
                refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor={COLORS.primary} />}
            >
                {activeTab === "PNL" ? <CropPnlReportTab data={pnlQuery.data} isLoading={pnlQuery.isLoading} onShare={() => void handleShareReport()} /> : null}
                {activeTab === "EXPENSES" ? <ExpenseBreakdownReportTab data={breakdownQuery.data} isLoading={breakdownQuery.isLoading} onShare={() => void handleShareReport()} /> : null}
                {activeTab === "LEDGER" ? (
                    <PartyLedgerReportTab
                        contacts={contacts}
                        selectedContactId={selectedContactId}
                        onSelectContact={setSelectedContactId}
                        data={ledgerQuery.data}
                        isLoading={ledgerQuery.isLoading}
                        onShare={() => void handleShareReport()}
                    />
                ) : null}
            </ScrollView>

            {/* Farm Filter Bottom Sheet Modal */}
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
                                    subtitle: t("farms.totalFarmsCount", { count: openFarms.length }),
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
                            <AppButton
                                title={t("khetiHub.applyFilter")}
                                onPress={() => {
                                    setSelectedFarmId(draftFarmId);
                                    setFarmModalVisible(false);
                                }}
                            />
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
        paddingHorizontal: SPACING.lg,
        paddingTop: SPACING.md,
        paddingBottom: SPACING.sm + 2,
        marginBottom: SPACING.sm + 2,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.border,
        gap: SPACING.sm,
    },
    title: {
        flex: 1,
        fontSize: FONT_SIZES.xl,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    tabsTrack: {
        flexDirection: "row",
        marginHorizontal: SPACING.lg,
        marginBottom: SPACING.sm,
        backgroundColor: COLORS.surfaceMuted,
        borderRadius: RADIUS.md,
        padding: 4,
        gap: 4,
    },
    tabPill: {
        flex: 1,
        paddingVertical: 9,
        borderRadius: RADIUS.sm,
        alignItems: "center",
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
    filterBlock: {
        paddingHorizontal: SPACING.lg,
        marginBottom: SPACING.sm,
        gap: SPACING.xs + 2,
    },
    farmTrigger: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
        backgroundColor: COLORS.surface,
        borderWidth: 1,
        borderColor: COLORS.border,
        borderRadius: RADIUS.md,
        paddingHorizontal: SPACING.md,
        paddingVertical: 9,
    },
    farmTriggerText: {
        flex: 1,
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    seasonRow: {
        gap: SPACING.xs,
        paddingVertical: 2,
    },
    seasonChip: {
        backgroundColor: COLORS.surface,
        borderWidth: 1,
        borderColor: COLORS.border,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.md,
        paddingVertical: 6,
    },
    seasonChipActive: {
        backgroundColor: COLORS.primary,
        borderColor: COLORS.primary,
    },
    seasonChipText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    seasonChipTextActive: {
        color: COLORS.textOnPrimary,
    },
    scrollBody: {
        flex: 1,
    },
    scrollContent: {
        paddingHorizontal: SPACING.lg,
        paddingTop: SPACING.xs,
        paddingBottom: SPACING.xxl,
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
