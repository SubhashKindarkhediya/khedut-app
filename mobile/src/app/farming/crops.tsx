import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { ArrowLeft, Plus, Sprout } from "lucide-react-native";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { AppButton, AppCard, FadeInSlide, FarmYearSwitcher, ScreenWrapper } from "@/components/ui";
import { COLORS, FONT_SIZES, RADIUS, ROUTES, SEASON_TYPE, SPACING, TOUCH_TARGET } from "@/constants";
import { CropCard } from "@/modules/farming/CropCard";
import { cropService, farmService } from "@/services";
import { useAppStore } from "@/store";

const SEASON_FILTERS: Array<"ALL" | SEASON_TYPE> = ["ALL", SEASON_TYPE.KHARIF, SEASON_TYPE.RABI, SEASON_TYPE.SUMMER, SEASON_TYPE.YEARLONG];

export default function CropsListScreen() {
    const { t } = useTranslation();
    const activeFarmYear = useAppStore((state) => state.activeFarmYear);
    const [selectedSeason, setSelectedSeason] = useState<"ALL" | SEASON_TYPE>("ALL");

    const { data: farms = [], refetch: refetchFarms } = useQuery({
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

    const farmNameById = useMemo(() => {
        const map = new Map<string, string>();
        for (const farm of farms) {
            map.set(farm.id, farm.name);
        }
        return map;
    }, [farms]);

    const filteredCrops = useMemo(() => {
        if (selectedSeason === "ALL") {
            return crops;
        }
        return crops.filter((crop) => {
            const cropSeasons = crop.seasons && crop.seasons.length > 0 ? crop.seasons : [crop.seasonType];
            return cropSeasons.includes(selectedSeason);
        });
    }, [crops, selectedSeason]);

    const openCreateCrop = () => {
        router.push({
            pathname: ROUTES.FARMING_CROP_FORM,
            ...(selectedSeason !== "ALL" ? { params: { defaultSeasonType: selectedSeason } } : {}),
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
                        {t("crops.tabCrops")}
                    </Text>
                </View>
                <FarmYearSwitcher />
            </View>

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

            <View style={styles.subHeaderRow}>
                <View style={styles.countPill}>
                    <Text style={styles.countLabel}>{t("crops.totalCropsCount", { count: filteredCrops.length })}</Text>
                </View>
                <Pressable onPress={openCreateCrop} style={styles.addBtn}>
                    <Plus size={16} color={COLORS.textOnPrimary} />
                    <Text style={styles.addBtnText}>{t("crops.addCrop")}</Text>
                </Pressable>
            </View>

            {isLoadingCrops ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={COLORS.primary} />
                </View>
            ) : (
                <FlatList
                    data={filteredCrops}
                    keyExtractor={(item) => item.id}
                    contentContainerStyle={styles.listContent}
                    onRefresh={() => {
                        void refetchFarms();
                        void refetchCrops();
                    }}
                    refreshing={isRefetchingCrops}
                    renderItem={({ item, index }) => (
                        <FadeInSlide delay={Math.min(index * 45, 220)} offsetY={10}>
                            <CropCard
                                crop={item}
                                farmName={farmNameById.get(item.farmId)}
                                onPress={() =>
                                    router.push({
                                        pathname: ROUTES.FARMING_CROP_FORM,
                                        params: { id: item.id },
                                    })
                                }
                            />
                        </FadeInSlide>
                    )}
                    ListEmptyComponent={
                        <AppCard style={styles.emptyCard}>
                            <View style={styles.emptyIcon}>
                                <Sprout size={30} color={COLORS.primary} />
                            </View>
                            <Text style={styles.emptyTitle}>{t("crops.emptyTitle")}</Text>
                            <Text style={styles.emptySubtitle}>{!activeFarmYear ? t("crops.needYearFirst") : farms.length === 0 ? t("crops.needFarmFirst") : t("crops.emptySubtitle")}</Text>
                            {activeFarmYear && farms.length > 0 ? <AppButton title={t("crops.addCrop")} onPress={openCreateCrop} style={styles.emptyBtn} /> : null}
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
        paddingBottom: SPACING.xs,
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
    filterScroll: {
        flexGrow: 0,
        marginBottom: SPACING.sm,
    },
    filterScrollContent: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.xs,
        paddingHorizontal: SPACING.md,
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
});
