import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { ArrowLeft, Plus, Tractor } from "lucide-react-native";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { AppButton, AppCard, FadeInSlide, ScreenWrapper } from "@/components/ui";
import { COLORS, FONT_SIZES, RADIUS, ROUTES, SPACING, TOUCH_TARGET } from "@/constants";
import { EquipmentCard } from "@/modules/equipment/EquipmentCard";
import { equipmentReportService, equipmentService } from "@/services";
import { formatRupees } from "@/utils";

export default function EquipmentsListScreen() {
    const { t } = useTranslation();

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
        data: report,
        refetch: refetchReport,
        isRefetching: isRefetchingReport,
    } = useQuery({
        queryKey: ["equipmentReport", "byEquipment"],
        queryFn: () => equipmentReportService.getByEquipment(),
    });

    const statsById = useMemo(() => {
        const map = new Map<string, typeof report extends undefined ? never : NonNullable<typeof report>["items"][number]>();
        for (const item of report?.items || []) {
            map.set(item.equipmentId, item);
        }
        return map;
    }, [report]);

    const handleRefresh = () => {
        void refetchEquipments();
        void refetchReport();
    };

    const totals = report?.totals ?? { equipmentsCount: equipments.length, totalRentalIncome: 0, totalAllExpenses: 0, netProfit: 0 };
    const isProfit = totals.netProfit >= 0;

    return (
        <ScreenWrapper padded={false}>
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
                    <ArrowLeft size={22} color={COLORS.textPrimary} />
                </Pressable>
                <View style={styles.titleWrap}>
                    <Text style={styles.title} numberOfLines={1}>
                        {t("equipment.equipmentsListTitle")}
                    </Text>
                </View>
                <Pressable onPress={() => router.push(ROUTES.EQUIPMENT_FORM)} style={styles.addBtn} hitSlop={6}>
                    <Plus size={16} color={COLORS.textOnPrimary} />
                    <Text style={styles.addBtnText}>{t("equipment.addNewEquipment")}</Text>
                </Pressable>
            </View>

            {equipments.length > 0 ? (
                <View style={styles.summaryStrip}>
                    <View style={styles.summaryCol}>
                        <Text style={styles.summaryLabel}>{t("equipment.totalIncome")}</Text>
                        <Text style={[styles.summaryValue, { color: COLORS.success }]} numberOfLines={1}>
                            {formatRupees(totals.totalRentalIncome)}
                        </Text>
                    </View>
                    <View style={styles.summaryDivider} />
                    <View style={styles.summaryCol}>
                        <Text style={styles.summaryLabel}>{t("equipment.totalExpense")}</Text>
                        <Text style={[styles.summaryValue, { color: COLORS.danger }]} numberOfLines={1}>
                            {formatRupees(totals.totalAllExpenses)}
                        </Text>
                    </View>
                    <View style={styles.summaryDivider} />
                    <View style={styles.summaryCol}>
                        <Text style={styles.summaryLabel}>{isProfit ? t("equipment.netProfitLabel") : t("equipment.netLossLabel")}</Text>
                        <Text style={[styles.summaryValue, { color: isProfit ? COLORS.equipmentPrimary : COLORS.danger }]} numberOfLines={1}>
                            {formatRupees(isProfit ? totals.netProfit : Math.abs(totals.netProfit))}
                        </Text>
                    </View>
                </View>
            ) : null}

            {isLoadingEquipments ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={COLORS.equipmentPrimary} />
                </View>
            ) : (
                <FlatList
                    data={equipments}
                    keyExtractor={(item) => item.id}
                    contentContainerStyle={styles.listContent}
                    onRefresh={handleRefresh}
                    refreshing={isRefetchingEquipments || isRefetchingReport}
                    renderItem={({ item, index }) => (
                        <FadeInSlide delay={Math.min(index * 40, 200)} offsetY={10}>
                            <EquipmentCard
                                equipment={item}
                                stats={statsById.get(item.id)}
                                onPress={() =>
                                    router.push({
                                        pathname: ROUTES.EQUIPMENT_DETAIL,
                                        params: { id: item.id },
                                    })
                                }
                            />
                        </FadeInSlide>
                    )}
                    ListEmptyComponent={
                        <AppCard style={styles.emptyCard}>
                            <View style={styles.emptyIcon}>
                                <Tractor size={30} color={COLORS.equipmentPrimary} />
                            </View>
                            <Text style={styles.emptyTitle}>{t("equipment.equipmentsEmptyTitle")}</Text>
                            <Text style={styles.emptySubtitle}>{t("equipment.equipmentsEmptySub")}</Text>
                            <AppButton title={t("equipment.addEquipment")} onPress={() => router.push(ROUTES.EQUIPMENT_FORM)} primaryColor={COLORS.equipmentPrimary} style={styles.emptyBtn} />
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
    title: {
        fontSize: FONT_SIZES.xl,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    addBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: COLORS.equipmentPrimary,
        paddingHorizontal: SPACING.md,
        paddingVertical: 8,
        borderRadius: RADIUS.pill,
    },
    addBtnText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "800",
        color: COLORS.textOnPrimary,
    },
    summaryStrip: {
        flexDirection: "row",
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.md + 2,
        borderWidth: 1,
        borderColor: COLORS.border,
        marginHorizontal: SPACING.md,
        marginTop: SPACING.xs,
        marginBottom: SPACING.sm,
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
        marginTop: 2,
    },
    center: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    listContent: {
        paddingHorizontal: SPACING.md,
        paddingTop: SPACING.xs,
        paddingBottom: SPACING.xxl,
    },
    emptyCard: {
        alignItems: "center",
        paddingVertical: SPACING.xl,
        marginTop: SPACING.md,
    },
    emptyIcon: {
        width: 58,
        height: 58,
        borderRadius: 29,
        backgroundColor: COLORS.equipmentPrimaryTint,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: SPACING.md,
    },
    emptyTitle: {
        fontSize: FONT_SIZES.lg,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    emptySubtitle: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.textSecondary,
        textAlign: "center",
        marginTop: 6,
        lineHeight: 20,
    },
    emptyBtn: {
        marginTop: SPACING.lg,
        minWidth: 190,
    },
});
