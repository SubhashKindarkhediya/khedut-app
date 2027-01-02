import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { ArrowLeft, LandPlot, Plus, RotateCcw } from "lucide-react-native";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { AppButton, AppCard, FadeInSlide, FarmYearSwitcher, ScreenWrapper } from "@/components/ui";
import { COLORS, CROP_STATUS, FONT_SIZES, LAND_TYPE, RADIUS, ROUTES, SPACING, TOUCH_TARGET } from "@/constants";
import { FarmCard } from "@/modules/farming/FarmCard";
import { cropService, farmService } from "@/services";
import { showErrorToast, useAppStore } from "@/store";
import { extractApiErrorMessage, isFarmClosedInYear } from "@/utils";

const LAND_FILTERS: Array<"ALL" | LAND_TYPE> = ["ALL", LAND_TYPE.OWN, LAND_TYPE.LEASED, LAND_TYPE.SHARECROP];

export default function FarmsListScreen() {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const activeFarmYear = useAppStore((state) => state.activeFarmYear);
    const [selectedLandType, setSelectedLandType] = useState<"ALL" | LAND_TYPE>("ALL");

    const {
        data: farms = [],
        isLoading: isLoadingFarms,
        refetch: refetchFarms,
        isRefetching: isRefetchingFarms,
    } = useQuery({
        queryKey: ["farms"],
        queryFn: () => farmService.getAll(),
    });

    const { data: crops = [], refetch: refetchCrops } = useQuery({
        queryKey: ["crops", activeFarmYear?.id],
        queryFn: () => cropService.getAll({ farmYearId: activeFarmYear?.id }),
        enabled: Boolean(activeFarmYear?.id),
    });

    const activeCropsByFarmId = useMemo(() => {
        const counts = new Map<string, number>();
        for (const crop of crops) {
            if (crop.status === CROP_STATUS.ACTIVE) {
                counts.set(crop.farmId, (counts.get(crop.farmId) || 0) + 1);
            }
        }
        return counts;
    }, [crops]);

    const filteredFarms = useMemo(() => {
        if (selectedLandType === "ALL") {
            return farms;
        }
        return farms.filter((farm) => farm.landType === selectedLandType);
    }, [farms, selectedLandType]);

    const openFarms = useMemo(() => filteredFarms.filter((f) => !isFarmClosedInYear(f, activeFarmYear?.id)), [filteredFarms, activeFarmYear?.id]);
    const closedFarms = useMemo(() => filteredFarms.filter((f) => isFarmClosedInYear(f, activeFarmYear?.id)), [filteredFarms, activeFarmYear?.id]);

    const reopenMutation = useMutation({
        mutationFn: (farmId: string) =>
            farmService.updateYearStatus(farmId, {
                farmYearId: activeFarmYear?.id as string,
                isClosed: false,
            }),
        onSuccess: async () => {
            await Promise.all([queryClient.invalidateQueries({ queryKey: ["farms"] }), queryClient.invalidateQueries({ queryKey: ["dashboard"] })]);
        },
        onError: (err) => {
            showErrorToast(extractApiErrorMessage(err));
        },
    });

    const openCreateFarm = () => {
        router.push({
            pathname: ROUTES.FARMING_FARM_FORM,
            ...(selectedLandType !== "ALL" ? { params: { defaultLandType: selectedLandType } } : {}),
        });
    };

    return (
        <ScreenWrapper padded={false}>
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
                    <ArrowLeft size={22} color={COLORS.textPrimary} />
                </Pressable>
                <View style={styles.titleWrap}>
                    <Text style={styles.title} numberOfLines={1}>
                        {t("farms.myFarms")}
                    </Text>
                </View>
                <FarmYearSwitcher />
            </View>

            <View style={styles.filterWrap}>
                {LAND_FILTERS.map((typeKey) => {
                    const isActive = selectedLandType === typeKey;
                    return (
                        <Pressable key={typeKey} onPress={() => setSelectedLandType(typeKey)} style={[styles.filterChip, isActive && styles.filterChipActive]}>
                            <Text style={[styles.filterChipText, isActive && styles.filterChipTextActive]}>{t(`farms.landTypes.${typeKey}`)}</Text>
                        </Pressable>
                    );
                })}
            </View>

            <View style={styles.subHeaderRow}>
                <View style={styles.countPill}>
                    <Text style={styles.countLabel}>{t("farms.totalFarmsCount", { count: openFarms.length })}</Text>
                </View>
                <Pressable onPress={openCreateFarm} style={styles.addBtn}>
                    <Plus size={16} color={COLORS.textOnPrimary} />
                    <Text style={styles.addBtnText}>{t("farms.addFarm")}</Text>
                </Pressable>
            </View>

            {isLoadingFarms ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={COLORS.primary} />
                </View>
            ) : (
                <FlatList
                    data={openFarms}
                    keyExtractor={(item) => item.id}
                    contentContainerStyle={styles.listContent}
                    onRefresh={() => {
                        void refetchFarms();
                        void refetchCrops();
                    }}
                    refreshing={isRefetchingFarms}
                    renderItem={({ item, index }) => (
                        <FadeInSlide delay={Math.min(index * 45, 220)} offsetY={10}>
                            <FarmCard
                                farm={item}
                                activeCropCount={activeCropsByFarmId.get(item.id) || 0}
                                onPress={() =>
                                    router.push({
                                        pathname: ROUTES.FARMING_FARM_DETAIL,
                                        params: { id: item.id },
                                    })
                                }
                            />
                        </FadeInSlide>
                    )}
                    ListFooterComponent={
                        closedFarms.length > 0 && activeFarmYear?.id ? (
                            <View style={styles.closedSection}>
                                <Text style={styles.closedSectionTitle}>{t("farms.closedSectionTitle", { year: activeFarmYear.label, count: closedFarms.length })}</Text>
                                {closedFarms.map((farm) => (
                                    <View key={farm.id} style={styles.closedFarmWrap}>
                                        <FarmCard
                                            farm={farm}
                                            isClosedInYear
                                            onPress={() =>
                                                router.push({
                                                    pathname: ROUTES.FARMING_FARM_DETAIL,
                                                    params: { id: farm.id },
                                                })
                                            }
                                        />
                                        <Pressable onPress={() => reopenMutation.mutate(farm.id)} disabled={reopenMutation.isPending} style={styles.reopenBtn}>
                                            <RotateCcw size={14} color={COLORS.primary} />
                                            <Text style={styles.reopenBtnText}>{t("farms.reopenForYearBtn")}</Text>
                                        </Pressable>
                                    </View>
                                ))}
                            </View>
                        ) : undefined
                    }
                    ListEmptyComponent={
                        closedFarms.length === 0 ? (
                            <AppCard style={styles.emptyCard}>
                                <View style={styles.emptyIcon}>
                                    <LandPlot size={30} color={COLORS.primary} />
                                </View>
                                <Text style={styles.emptyTitle}>{t("farms.emptyTitle")}</Text>
                                <Text style={styles.emptySubtitle}>{t("farms.emptySubtitle")}</Text>
                                <AppButton title={t("farms.addFarm")} onPress={openCreateFarm} style={styles.emptyBtn} />
                            </AppCard>
                        ) : undefined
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
        backgroundColor: COLORS.primary,
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.sm,
        borderRadius: RADIUS.pill,
    },
    addBtnText: {
        color: COLORS.textOnPrimary,
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
    },
    subHeaderRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: SPACING.md,
        paddingBottom: SPACING.sm,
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
    filterWrap: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: SPACING.xs,
        paddingHorizontal: SPACING.md,
        paddingBottom: SPACING.sm,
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
    listContent: {
        paddingHorizontal: SPACING.md,
        paddingBottom: SPACING.xxl,
    },
    center: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    emptyCard: {
        alignItems: "center",
        paddingVertical: SPACING.xl,
        marginTop: SPACING.md,
    },
    emptyIcon: {
        width: 56,
        height: 56,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.primaryTint,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: SPACING.md,
    },
    emptyTitle: {
        fontSize: FONT_SIZES.lg,
        fontWeight: "800",
        color: COLORS.textPrimary,
        textAlign: "center",
        marginBottom: SPACING.xs,
    },
    emptySubtitle: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.textSecondary,
        textAlign: "center",
        lineHeight: 20,
        marginBottom: SPACING.md,
    },
    emptyBtn: {
        alignSelf: "stretch",
    },
    closedSection: {
        marginTop: SPACING.md,
        paddingTop: SPACING.md,
        borderTopWidth: 1,
        borderTopColor: COLORS.border,
        gap: SPACING.xs,
    },
    closedSectionTitle: {
        fontSize: FONT_SIZES.xs + 1,
        fontWeight: "700",
        color: COLORS.textSecondary,
        marginBottom: SPACING.xs,
    },
    closedFarmWrap: {
        opacity: 0.88,
        marginBottom: SPACING.xs,
    },
    reopenBtn: {
        flexDirection: "row",
        alignItems: "center",
        alignSelf: "flex-end",
        gap: 5,
        backgroundColor: COLORS.primaryTint,
        borderWidth: 1,
        borderColor: COLORS.primary,
        paddingHorizontal: SPACING.md,
        paddingVertical: 6,
        borderRadius: RADIUS.pill,
        marginTop: -4,
        marginBottom: SPACING.xs,
    },
    reopenBtnText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.primary,
    },
});
