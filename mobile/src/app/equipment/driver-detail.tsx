import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, Calendar, ChevronRight, MapPin, Phone, Plus, Trash2, UserCheck } from "lucide-react-native";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { AppCard, FadeInSlide, FarmYearSwitcher, ScalePressable, ScreenWrapper, ViewingOldYearBanner } from "@/components/ui";
import { COLORS, EQUIPMENT_EXPENSE_CATEGORY, FONT_SIZES, PAYMENT_DIRECTION, PAYMENT_TARGET_TYPE, RADIUS, ROUTES, SPACING, TOUCH_TARGET } from "@/constants";
import { PaymentModal } from "@/modules/farming/PaymentModal";
import { equipmentReportService, paymentService } from "@/services";
import { showErrorToast, showSuccessToast, useAppStore } from "@/store";
import { extractApiErrorMessage, formatDisplayDate, formatRupees } from "@/utils";

type TDriverEntryFilter = "ALL" | "TRIP" | "SALARY" | "PAYOUT";

interface IDriverEntryItem {
    key: string;
    kind: "TRIP" | "SALARY" | "PAYOUT";
    rawId: string;
    date: string;
    title: string;
    subtitle: string;
    amount: number;
}

export default function EquipmentDriverDetailScreen() {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const { driverId, driverName: paramDriverName } = useLocalSearchParams<{ driverId: string; driverName?: string }>();
    const activeFarmYear = useAppStore((state) => state.activeFarmYear);

    const [filter, setFilter] = useState<TDriverEntryFilter>("ALL");
    const [payModalOpen, setPayModalOpen] = useState(false);

    const {
        data: report,
        isLoading,
        refetch,
        isRefetching,
    } = useQuery({
        queryKey: ["equipmentReport", "driverLedger", activeFarmYear?.id, driverId],
        queryFn: () =>
            equipmentReportService.getDriverLedger({
                ...(activeFarmYear?.id ? { farmYearId: activeFarmYear.id } : {}),
                driverContactId: driverId,
            }),
        enabled: Boolean(driverId),
    });

    const deletePayoutMutation = useMutation({
        mutationFn: (paymentId: string) => paymentService.remove(paymentId),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ["equipmentReport"] });
            showSuccessToast(t("common.deleted"));
            void refetch();
        },
        onError: (error) => {
            showErrorToast(extractApiErrorMessage(error));
        },
    });

    const confirmDeletePayout = (paymentId: string, amount: number) => {
        Alert.alert(t("actions.delete"), t("expenses.deletePaymentConfirm", { amount: formatRupees(amount) }), [
            { text: t("common.no"), style: "cancel" },
            { text: t("common.yes"), style: "destructive", onPress: () => deletePayoutMutation.mutate(paymentId) },
        ]);
    };

    const driver = report?.drivers?.[0];
    const displayName = driver?.driverName || paramDriverName || t("equipment.driverDetailTitle");

    const allEntries: IDriverEntryItem[] = useMemo(() => {
        if (!driver) {
            return [];
        }
        const items: IDriverEntryItem[] = [];
        for (const tr of driver.trips) {
            items.push({
                key: `TRIP-${tr.id}`,
                kind: "TRIP",
                rawId: tr.id,
                date: tr.rentalDate,
                title: tr.workTitle,
                subtitle: [tr.equipmentName, tr.partyName].filter(Boolean).join(" • "),
                amount: tr.driverFeeAmount,
            });
        }
        for (const sal of driver.salaries) {
            items.push({
                key: `SALARY-${sal.id}`,
                kind: "SALARY",
                rawId: sal.id,
                date: sal.expenseDate,
                title: sal.title,
                subtitle: sal.equipmentName || "",
                amount: sal.totalAmount,
            });
        }
        for (const pay of driver.payouts) {
            items.push({
                key: `PAYOUT-${pay.id}`,
                kind: "PAYOUT",
                rawId: pay.id,
                date: pay.paymentDate,
                title: t(`expenses.paymentModes.${pay.paymentMode}`),
                subtitle: pay.notes || "",
                amount: pay.amount,
            });
        }
        return items.sort((a, b) => b.date.localeCompare(a.date));
    }, [driver, t]);

    const tripsCount = driver?.trips.length ?? 0;
    const salariesCount = driver?.salaries.length ?? 0;
    const payoutsCount = driver?.payouts.length ?? 0;

    const filteredEntries = useMemo(() => {
        if (filter === "ALL") {
            return allEntries;
        }
        return allEntries.filter((x) => x.kind === filter);
    }, [allEntries, filter]);

    const balance = driver?.balancePayable ?? 0;
    const balanceLabel = balance < 0 ? t("equipment.driverAdvanceGiven") : t("equipment.driverBalancePayable");
    const balanceColor = balance > 0 ? COLORS.warning : balance < 0 ? COLORS.infoBlue : COLORS.success;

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
                    {driver?.village || driver?.phone ? (
                        <View style={styles.headerSubRow}>
                            {driver.village ? (
                                <View style={styles.headerMetaChip}>
                                    <MapPin size={11} color={COLORS.textSecondary} />
                                    <Text style={styles.headerSubText} numberOfLines={1}>
                                        {driver.village}
                                    </Text>
                                </View>
                            ) : null}
                            {driver.phone ? (
                                <View style={styles.headerMetaChip}>
                                    <Phone size={11} color={COLORS.textSecondary} />
                                    <Text style={styles.headerSubText}>{driver.phone}</Text>
                                </View>
                            ) : null}
                        </View>
                    ) : (
                        <Text style={styles.headerSubText}>{t("equipment.driverDetailTitle")}</Text>
                    )}
                </View>
                <FarmYearSwitcher />
            </View>

            <ViewingOldYearBanner />

            <View style={styles.summaryStrip}>
                <View style={styles.summaryCol}>
                    <Text style={styles.summaryLabel}>{t("equipment.driverTotalEarned")}</Text>
                    <Text style={styles.summaryValue} numberOfLines={1}>
                        {formatRupees(driver?.totalEarned ?? 0)}
                    </Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryCol}>
                    <Text style={styles.summaryLabel}>{t("equipment.driverTotalPaid")}</Text>
                    <Text style={[styles.summaryValue, { color: COLORS.success }]} numberOfLines={1}>
                        {formatRupees(driver?.totalPaid ?? 0)}
                    </Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryCol}>
                    <Text style={styles.summaryLabel}>{balanceLabel}</Text>
                    <Text style={[styles.summaryValue, { color: balanceColor }]} numberOfLines={1}>
                        {formatRupees(Math.abs(balance))}
                    </Text>
                </View>
            </View>

            <View style={styles.filtersContainer}>
                <View style={styles.driverQuickRow}>
                    <Pressable
                        onPress={() =>
                            router.push({
                                pathname: ROUTES.EQUIPMENT_EXPENSE_FORM,
                                params: {
                                    category: EQUIPMENT_EXPENSE_CATEGORY.DRIVER_SALARY,
                                    contactId: driverId,
                                },
                            })
                        }
                        style={styles.salaryActionBtn}
                    >
                        <Plus size={14} color={COLORS.driverPurple} />
                        <Text style={styles.salaryActionBtnText}>{t("equipment.addDriverSalaryBtn")}</Text>
                    </Pressable>
                    <Pressable onPress={() => setPayModalOpen(true)} style={styles.payoutActionBtn}>
                        <Plus size={14} color={COLORS.textOnPrimary} />
                        <Text style={styles.payoutActionBtnText}>{t("equipment.payDriverBtn").replace(/^\+\s*/, "")}</Text>
                    </Pressable>
                </View>

                {allEntries.length > 0 ? (
                    <View style={styles.statusSegmentedTrack}>
                        <Pressable onPress={() => setFilter("ALL")} style={[styles.statusTab, filter === "ALL" && styles.statusTabActive]}>
                            <Text style={[styles.statusTabText, filter === "ALL" && styles.statusTabTextActive]} numberOfLines={1}>
                                {t("equipment.partyFilterAll", { count: allEntries.length })}
                            </Text>
                        </Pressable>
                        <Pressable onPress={() => setFilter("TRIP")} style={[styles.statusTab, filter === "TRIP" && styles.statusTabActive]}>
                            <Text style={[styles.statusTabText, filter === "TRIP" && styles.statusTabTextActive]} numberOfLines={1}>
                                {t("equipment.driverFilterTrips", { count: tripsCount })}
                            </Text>
                        </Pressable>
                        <Pressable onPress={() => setFilter("SALARY")} style={[styles.statusTab, filter === "SALARY" && styles.statusTabActive]}>
                            <Text style={[styles.statusTabText, filter === "SALARY" && styles.statusTabTextActive]} numberOfLines={1}>
                                {t("equipment.driverFilterSalaries", { count: salariesCount })}
                            </Text>
                        </Pressable>
                        <Pressable onPress={() => setFilter("PAYOUT")} style={[styles.statusTab, filter === "PAYOUT" && styles.statusTabActive]}>
                            <Text style={[styles.statusTabText, filter === "PAYOUT" && styles.statusTabTextActive]} numberOfLines={1}>
                                {t("equipment.driverFilterPayouts", { count: payoutsCount })}
                            </Text>
                        </Pressable>
                    </View>
                ) : null}
            </View>

            <View style={styles.subHeaderRow}>
                <View style={styles.countPill}>
                    <Text style={styles.countLabel}>{t("equipment.expensesCountLabel", { count: filteredEntries.length })}</Text>
                </View>
            </View>

            {isLoading && !driver ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={COLORS.driverPurple} />
                </View>
            ) : (
                <FlatList
                    data={filteredEntries}
                    keyExtractor={(item) => item.key}
                    contentContainerStyle={filteredEntries.length === 0 ? styles.emptyContainer : styles.listContent}
                    refreshing={isRefetching}
                    onRefresh={() => void refetch()}
                    showsVerticalScrollIndicator={false}
                    renderItem={({ item, index }) => {
                        const badgeStyle =
                            item.kind === "PAYOUT"
                                ? { bg: COLORS.successTint, text: COLORS.success, label: t("equipment.payoutsLabel") }
                                : item.kind === "SALARY"
                                  ? { bg: COLORS.warningTint, text: COLORS.warning, label: t("equipment.salaryLabel") }
                                  : { bg: COLORS.slateTagBg, text: COLORS.slateTagText, label: t("equipment.tripFeesLabel") };

                        const handleOpenEntry = () => {
                            if (item.kind === "TRIP") {
                                router.push({ pathname: ROUTES.EQUIPMENT_RENTAL_DETAIL, params: { id: item.rawId } });
                            } else if (item.kind === "SALARY") {
                                router.push({ pathname: ROUTES.EQUIPMENT_EXPENSE_DETAIL, params: { id: item.rawId } });
                            }
                        };

                        return (
                            <FadeInSlide delay={Math.min(index * 35, 180)} offsetY={8}>
                                <ScalePressable onPress={handleOpenEntry} disabled={item.kind === "PAYOUT"} activeScale={0.985} contentStyle={styles.entryCard}>
                                    <View style={styles.entryTopRow}>
                                        <View style={styles.entryInfoCol}>
                                            <Text style={styles.entryTitle} numberOfLines={1}>
                                                {item.title}
                                            </Text>
                                            <View style={styles.entryMetaRow}>
                                                <View style={[styles.typeBadge, { backgroundColor: badgeStyle.bg }]}>
                                                    <Text style={[styles.typeBadgeText, { color: badgeStyle.text }]}>{badgeStyle.label}</Text>
                                                </View>
                                                <View style={styles.dateChip}>
                                                    <Calendar size={11} color={COLORS.textMuted} />
                                                    <Text style={styles.dateText}>{formatDisplayDate(item.date)}</Text>
                                                </View>
                                            </View>
                                        </View>

                                        <View style={styles.entryRightCol}>
                                            <Text style={[styles.entryAmount, { color: item.kind === "PAYOUT" ? COLORS.success : COLORS.textPrimary }]}>{formatRupees(item.amount)}</Text>
                                            {item.kind === "PAYOUT" ? (
                                                <Pressable
                                                    onPress={(e) => {
                                                        e.stopPropagation();
                                                        confirmDeletePayout(item.rawId, item.amount);
                                                    }}
                                                    style={styles.deleteIconBtn}
                                                    hitSlop={8}
                                                >
                                                    <Trash2 size={14} color={COLORS.danger} />
                                                </Pressable>
                                            ) : (
                                                <ChevronRight size={16} color={COLORS.textMuted} />
                                            )}
                                        </View>
                                    </View>

                                    {item.subtitle ? (
                                        <Text style={styles.entrySubtitle} numberOfLines={1}>
                                            {item.subtitle}
                                        </Text>
                                    ) : null}
                                </ScalePressable>
                            </FadeInSlide>
                        );
                    }}
                    ListEmptyComponent={
                        <AppCard style={styles.emptyCard}>
                            <View style={styles.emptyIconBox}>
                                <UserCheck size={26} color={COLORS.driverPurple} />
                            </View>
                            <Text style={styles.emptyTitle}>{allEntries.length === 0 ? t("equipment.driversEmptyTitle") : t("equipment.driverEntriesEmpty")}</Text>
                        </AppCard>
                    }
                />
            )}

            <PaymentModal
                visible={payModalOpen}
                onClose={() => setPayModalOpen(false)}
                targetType={PAYMENT_TARGET_TYPE.EQUIPMENT_DRIVER}
                targetId={driverId}
                title={displayName}
                maxAmount={0}
                unbounded
                farmYearId={activeFarmYear?.id}
                direction={PAYMENT_DIRECTION.OUT}
                onSuccess={() => {
                    void queryClient.invalidateQueries({ queryKey: ["equipmentReport"] });
                    void refetch();
                }}
            />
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
    driverQuickRow: {
        flexDirection: "row",
        gap: SPACING.xs + 2,
    },
    salaryActionBtn: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 5,
        backgroundColor: COLORS.driverPurpleTint,
        borderWidth: 1,
        borderColor: COLORS.driverPurpleBorder,
        borderRadius: RADIUS.md,
        paddingVertical: 9,
    },
    salaryActionBtnText: {
        fontSize: FONT_SIZES.xs + 1,
        fontWeight: "700",
        color: COLORS.driverPurple,
    },
    payoutActionBtn: {
        flex: 1.15,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 5,
        backgroundColor: COLORS.driverPurple,
        borderRadius: RADIUS.md,
        paddingVertical: 9,
    },
    payoutActionBtnText: {
        fontSize: FONT_SIZES.xs + 1,
        fontWeight: "700",
        color: COLORS.textOnPrimary,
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
        fontSize: 11.5,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    statusTabTextActive: {
        color: COLORS.driverPurple,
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
    payAddBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: COLORS.driverPurple,
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.sm,
        borderRadius: RADIUS.pill,
    },
    payAddBtnText: {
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
    entryCard: {
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.md + 2,
        borderWidth: 1,
        borderColor: COLORS.border,
        paddingHorizontal: SPACING.md - 2,
        paddingVertical: SPACING.sm + 2,
        marginBottom: SPACING.xs + 3,
        gap: 4,
        shadowColor: "#1F2937",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.03,
        shadowRadius: 2,
        elevation: 1,
    },
    entryTopRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: SPACING.sm,
    },
    entryInfoCol: {
        flex: 1,
        gap: 4,
    },
    entryTitle: {
        fontSize: FONT_SIZES.md - 1,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    entryMetaRow: {
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 6,
    },
    typeBadge: {
        borderRadius: RADIUS.pill,
        paddingHorizontal: 7,
        paddingVertical: 1.5,
    },
    typeBadgeText: {
        fontSize: 10.5,
        fontWeight: "700",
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
    entryRightCol: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    entryAmount: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
    },
    deleteIconBtn: {
        padding: 4,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.dangerTint,
    },
    entrySubtitle: {
        fontSize: 12,
        color: COLORS.textSecondary,
        fontWeight: "500",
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
        backgroundColor: COLORS.driverPurpleTint,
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
