import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, ChevronRight, MapPin, Phone, Search, Users, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { AppCard, FadeInSlide, FarmYearSwitcher, ScalePressable, ScreenWrapper, ViewingOldYearBanner, VoiceMicButton } from "@/components/ui";
import { COLORS, FONT_SIZES, RADIUS, ROUTES, SPACING, TOUCH_TARGET } from "@/constants";
import { equipmentReportService } from "@/services";
import { useAppStore } from "@/store";
import type { IEquipmentPartyLedgerRow } from "@/types";
import { formatRupees } from "@/utils";

type TPartyFilter = "ALL" | "PENDING";

export default function EquipmentPartyLedgerScreen() {
    const { t } = useTranslation();
    const { initialFilter } = useLocalSearchParams<{ initialFilter?: string }>();
    const activeFarmYear = useAppStore((state) => state.activeFarmYear);

    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState<TPartyFilter>(initialFilter === "PENDING" ? "PENDING" : "ALL");

    const {
        data: report,
        isLoading,
        refetch,
        isRefetching,
    } = useQuery({
        queryKey: ["equipmentReport", "partyLedger", activeFarmYear?.id],
        queryFn: () => equipmentReportService.getPartyLedger(activeFarmYear?.id ? { farmYearId: activeFarmYear.id } : undefined),
    });

    const allParties = report?.parties || [];
    const pendingPartiesCount = useMemo(() => allParties.filter((p) => p.totalPending > 0).length, [allParties]);

    const filteredParties = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return allParties.filter((p) => {
            if (statusFilter === "PENDING" && p.totalPending <= 0) {
                return false;
            }
            if (!q) {
                return true;
            }
            return p.contactName.toLowerCase().includes(q) || (p.phone || "").toLowerCase().includes(q) || (p.village || "").toLowerCase().includes(q);
        });
    }, [allParties, statusFilter, searchQuery]);

    const totals = report?.totals ?? { partiesCount: 0, totalBilled: 0, totalReceived: 0, totalPending: 0 };
    const hasActiveFilters = searchQuery.trim().length > 0;

    const handleOpenParty = (party: IEquipmentPartyLedgerRow) => {
        router.push({
            pathname: ROUTES.EQUIPMENT_PARTY_DETAIL,
            params: {
                partyId: party.contactId,
                partyName: party.contactName,
                ...(statusFilter === "PENDING" ? { initialFilter: "PENDING" } : {}),
            },
        });
    };

    return (
        <ScreenWrapper padded={false}>
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
                    <ArrowLeft size={22} color={COLORS.textPrimary} />
                </Pressable>
                <View style={styles.titleWrap}>
                    <Text style={styles.headerTitle} numberOfLines={1}>
                        {statusFilter === "PENDING" ? t("equipment.partyPendingTitle") : t("equipment.menuPartyLedger")}
                    </Text>
                </View>
                <FarmYearSwitcher />
            </View>

            <ViewingOldYearBanner />

            <View style={styles.summaryStrip}>
                <View style={styles.summaryCol}>
                    <Text style={styles.summaryLabel}>{t("equipment.totalBilledLabel")}</Text>
                    <Text style={styles.summaryValue} numberOfLines={1}>
                        {formatRupees(totals.totalBilled)}
                    </Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryCol}>
                    <Text style={styles.summaryLabel}>{t("equipment.totalReceivedLabel")}</Text>
                    <Text style={[styles.summaryValue, { color: COLORS.success }]} numberOfLines={1}>
                        {formatRupees(totals.totalReceived)}
                    </Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryCol}>
                    <Text style={styles.summaryLabel}>{t("equipment.pendingReceiveLabel")}</Text>
                    <Text style={[styles.summaryValue, { color: totals.totalPending > 0 ? COLORS.warning : COLORS.textSecondary }]} numberOfLines={1}>
                        {formatRupees(totals.totalPending)}
                    </Text>
                </View>
            </View>

            <View style={styles.filtersContainer}>
                <View style={styles.searchBar}>
                    <Search size={17} color={COLORS.textMuted} />
                    <TextInput value={searchQuery} onChangeText={setSearchQuery} placeholder={t("actions.search")} placeholderTextColor={COLORS.textMuted} style={styles.searchInput} />
                    {searchQuery ? (
                        <Pressable onPress={() => setSearchQuery("")} hitSlop={8}>
                            <X size={16} color={COLORS.textMuted} />
                        </Pressable>
                    ) : null}
                    <VoiceMicButton value={searchQuery} onChangeText={setSearchQuery} />
                </View>

                {allParties.length > 0 ? (
                    <View style={styles.statusSegmentedTrack}>
                        <Pressable onPress={() => setStatusFilter("ALL")} style={[styles.statusTab, statusFilter === "ALL" && styles.statusTabActive]}>
                            <Text style={[styles.statusTabText, statusFilter === "ALL" && styles.statusTabTextActive]} numberOfLines={1}>
                                {t("equipment.partyFilterAll", { count: allParties.length })}
                            </Text>
                        </Pressable>
                        <Pressable onPress={() => setStatusFilter("PENDING")} style={[styles.statusTab, statusFilter === "PENDING" && styles.statusTabActive]}>
                            <Text style={[styles.statusTabText, statusFilter === "PENDING" && styles.statusTabTextActive]} numberOfLines={1}>
                                {t("equipment.partyFilterPending", { count: pendingPartiesCount })}
                            </Text>
                        </Pressable>
                    </View>
                ) : null}

                {statusFilter === "PENDING" ? <Text style={styles.pendingNoteText}>{t("equipment.partyPendingNote")}</Text> : null}
            </View>

            <View style={styles.subHeaderRow}>
                <View style={styles.countGroup}>
                    <View style={styles.countPill}>
                        <Text style={styles.countLabel}>{t("equipment.partyCountBadge", { count: filteredParties.length })}</Text>
                    </View>
                    {hasActiveFilters ? (
                        <Pressable onPress={() => setSearchQuery("")} hitSlop={6}>
                            <Text style={styles.clearFiltersLink}>{t("actions.clear")}</Text>
                        </Pressable>
                    ) : null}
                </View>
            </View>

            {isLoading ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={COLORS.equipmentPrimary} />
                </View>
            ) : (
                <FlatList
                    data={filteredParties}
                    keyExtractor={(item) => item.contactId}
                    contentContainerStyle={filteredParties.length === 0 ? styles.emptyContainer : styles.listContent}
                    refreshing={isRefetching}
                    onRefresh={() => void refetch()}
                    showsVerticalScrollIndicator={false}
                    renderItem={({ item: party, index }) => {
                        const hasPending = party.totalPending > 0;
                        const avatarInitial = party.contactName.trim().charAt(0).toUpperCase() || "?";
                        return (
                            <FadeInSlide delay={Math.min(index * 35, 180)} offsetY={8}>
                                <ScalePressable onPress={() => handleOpenParty(party)} activeScale={0.985} contentStyle={styles.partyCard}>
                                    <View style={styles.cardHeaderRow}>
                                        <View style={[styles.avatarCircle, hasPending ? styles.avatarPending : styles.avatarSettled]}>
                                            <Text style={[styles.avatarLetter, hasPending ? styles.avatarLetterPending : styles.avatarLetterSettled]}>{avatarInitial}</Text>
                                        </View>

                                        <View style={styles.identityCol}>
                                            <Text style={styles.partyName} numberOfLines={1}>
                                                {party.contactName}
                                            </Text>
                                            {party.village || party.phone ? (
                                                <View style={styles.metaRow}>
                                                    {party.village ? (
                                                        <View style={styles.metaChip}>
                                                            <MapPin size={11} color={COLORS.textMuted} />
                                                            <Text style={styles.metaText} numberOfLines={1}>
                                                                {party.village}
                                                            </Text>
                                                        </View>
                                                    ) : null}
                                                    {party.village && party.phone ? <Text style={styles.dotSep}>•</Text> : null}
                                                    {party.phone ? (
                                                        <View style={styles.metaChip}>
                                                            <Phone size={11} color={COLORS.textMuted} />
                                                            <Text style={styles.metaText}>{party.phone}</Text>
                                                        </View>
                                                    ) : null}
                                                </View>
                                            ) : null}
                                        </View>

                                        <View style={styles.headerRightCol}>
                                            <View style={styles.tripsBadge}>
                                                <Text style={styles.tripsBadgeText}>{t("equipment.tripsCountBadge", { count: party.rentalsCount })}</Text>
                                            </View>
                                            <ChevronRight size={16} color={COLORS.textMuted} />
                                        </View>
                                    </View>

                                    <View style={styles.metricsStrip}>
                                        <View style={styles.metricCol}>
                                            <Text style={styles.metricLabel} numberOfLines={1}>
                                                {t("equipment.totalBilledLabel")}
                                            </Text>
                                            <Text style={styles.metricValue} numberOfLines={1}>
                                                {formatRupees(party.totalBilled)}
                                            </Text>
                                        </View>

                                        <View style={styles.metricDivider} />

                                        <View style={styles.metricCol}>
                                            <Text style={styles.metricLabel} numberOfLines={1}>
                                                {t("equipment.totalReceivedLabel")}
                                            </Text>
                                            <Text style={[styles.metricValue, { color: COLORS.success }]} numberOfLines={1}>
                                                {formatRupees(party.totalReceived)}
                                            </Text>
                                        </View>

                                        <View style={styles.metricDivider} />

                                        <View style={styles.metricCol}>
                                            <Text style={styles.metricLabel} numberOfLines={1}>
                                                {t("equipment.pendingReceiveLabel")}
                                            </Text>
                                            {hasPending ? (
                                                <Text style={[styles.metricValue, { color: COLORS.warning }]} numberOfLines={1}>
                                                    {formatRupees(party.totalPending)}
                                                </Text>
                                            ) : (
                                                <Text style={styles.settledValue} numberOfLines={1}>
                                                    {t("equipment.partySettledTag")}
                                                </Text>
                                            )}
                                        </View>
                                    </View>
                                </ScalePressable>
                            </FadeInSlide>
                        );
                    }}
                    ListEmptyComponent={
                        <AppCard style={styles.emptyCard}>
                            <View style={styles.emptyIconBox}>
                                <Users size={28} color={COLORS.warning} />
                            </View>
                            <Text style={styles.emptyTitle}>{t("equipment.partyEmptyTitle")}</Text>
                            <Text style={styles.emptySub}>{t("equipment.partyEmptySub")}</Text>
                        </AppCard>
                    }
                />
            )}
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
        fontSize: FONT_SIZES.xl,
        fontWeight: "800",
        color: COLORS.textPrimary,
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
    searchBar: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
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
    pendingNoteText: {
        fontSize: 11.5,
        fontWeight: "600",
        color: COLORS.warning,
        backgroundColor: COLORS.warningTint,
        borderRadius: RADIUS.sm,
        paddingHorizontal: SPACING.sm,
        paddingVertical: 5,
        lineHeight: 16,
    },
    subHeaderRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.xs + 2,
    },
    countGroup: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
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
    clearFiltersLink: {
        fontSize: FONT_SIZES.xs + 1,
        fontWeight: "700",
        color: COLORS.equipmentPrimary,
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
    emptyCard: {
        padding: SPACING.lg,
        alignItems: "center",
        gap: SPACING.sm,
    },
    emptyIconBox: {
        width: 56,
        height: 56,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.warningTint,
        justifyContent: "center",
        alignItems: "center",
    },
    emptyTitle: {
        fontSize: FONT_SIZES.lg,
        fontWeight: "800",
        color: COLORS.textPrimary,
        textAlign: "center",
    },
    emptySub: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.textSecondary,
        textAlign: "center",
    },
    partyCard: {
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.lg,
        borderWidth: 1,
        borderColor: COLORS.border,
        padding: SPACING.md - 1,
        marginBottom: SPACING.sm + 1,
        gap: SPACING.sm + 1,
        shadowColor: "#1F2937",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.04,
        shadowRadius: 3,
        elevation: 1,
    },
    cardHeaderRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm + 2,
    },
    avatarCircle: {
        width: 40,
        height: 40,
        borderRadius: RADIUS.pill,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
    },
    avatarPending: {
        backgroundColor: COLORS.equipmentPrimaryTint,
        borderColor: COLORS.equipmentPrimaryBorder,
    },
    avatarSettled: {
        backgroundColor: COLORS.successTint,
        borderColor: "#BBF7D0",
    },
    avatarLetter: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
    },
    avatarLetterPending: {
        color: COLORS.equipmentPrimary,
    },
    avatarLetterSettled: {
        color: COLORS.success,
    },
    identityCol: {
        flex: 1,
        justifyContent: "center",
        gap: 2,
    },
    partyName: {
        fontSize: 15.5,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    metaRow: {
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 5,
    },
    metaChip: {
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
        flexShrink: 1,
    },
    metaText: {
        fontSize: 11.5,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    dotSep: {
        fontSize: 11,
        color: COLORS.textMuted,
    },
    headerRightCol: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
    },
    tripsBadge: {
        backgroundColor: COLORS.slateTagBg,
        borderRadius: RADIUS.pill,
        paddingHorizontal: 8,
        paddingVertical: 3,
    },
    tripsBadgeText: {
        fontSize: 11,
        fontWeight: "700",
        color: COLORS.slateTagText,
    },
    metricsStrip: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: COLORS.background,
        borderRadius: RADIUS.md,
        borderWidth: 1,
        borderColor: COLORS.surfaceMuted,
        paddingVertical: 8,
        paddingHorizontal: 4,
    },
    metricCol: {
        flex: 1,
        alignItems: "center",
        paddingHorizontal: 4,
        gap: 2,
    },
    metricDivider: {
        width: 1,
        height: 26,
        backgroundColor: COLORS.border,
    },
    metricLabel: {
        fontSize: 10.5,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    metricValue: {
        fontSize: 13.5,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    settledValue: {
        fontSize: 11.5,
        fontWeight: "800",
        color: COLORS.success,
    },
});
