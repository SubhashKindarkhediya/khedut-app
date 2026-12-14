import { router } from "expo-router";
import { Calendar, Milk, ShoppingBag, Tractor, TrendingUp } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import { FadeInSlide, LanguageDropdown, ScreenWrapper } from "@/components/ui";
import { COLORS, FONT_SIZES, RADIUS, ROUTES, SPACING } from "@/constants";
import { GridModuleCard, HeroFarmingCard } from "@/modules/home/ModuleCard";
import { useAppStore, useAuthStore } from "@/store";
import { getTimeGreetingKey } from "@/utils";

export default function HomeScreen() {
    const { t } = useTranslation();
    const user = useAuthStore((state) => state.user);
    const activeFarmYear = useAppStore((state) => state.activeFarmYear);

    const displayName = user?.name?.trim() || t("home.farmerDefaultName");
    const greetingKey = getTimeGreetingKey();

    return (
        <ScreenWrapper scrollable contentContainerStyle={styles.container}>
            <FadeInSlide delay={0} offsetY={8}>
                <View style={styles.header}>
                    <View style={styles.headerText}>
                        <Text style={styles.greetingSmall}>{t(greetingKey)}</Text>
                        <Text style={styles.farmerName} numberOfLines={1}>
                            {displayName}
                        </Text>
                        {activeFarmYear ? (
                            <View style={styles.yearBadge}>
                                <Calendar size={12} color={COLORS.primary} />
                                <Text style={styles.yearBadgeText}>{t("home.activeYear", { label: activeFarmYear.label })}</Text>
                            </View>
                        ) : null}
                    </View>
                    <LanguageDropdown />
                </View>
            </FadeInSlide>

            <FadeInSlide delay={70} offsetY={16}>
                <HeroFarmingCard title={t("home.modules.farmingTitle")} description={t("home.modules.farmingDesc")} ctaLabel={t("common.open")} onPress={() => router.push(ROUTES.TABS_FARMING)} />
            </FadeInSlide>

            <FadeInSlide delay={140} offsetY={12}>
                <Text style={styles.sectionLabel}>{t("home.otherModulesTitle")}</Text>
            </FadeInSlide>

            <FadeInSlide delay={190} offsetY={16}>
                <View style={styles.gridRow}>
                    <GridModuleCard title={t("home.modules.equipmentTitle")} icon={<Tractor size={22} color={COLORS.infoBlue} />} iconBgColor={COLORS.infoBlueTint} />
                    <GridModuleCard title={t("home.modules.dairyTitle")} icon={<Milk size={22} color={COLORS.peach} />} iconBgColor={COLORS.peachTint} />
                </View>
            </FadeInSlide>

            <FadeInSlide delay={250} offsetY={16}>
                <View style={styles.gridRow}>
                    <GridModuleCard title={t("home.modules.mandiTitle")} icon={<TrendingUp size={22} color={COLORS.warning} />} iconBgColor={COLORS.warningTint} />
                    <GridModuleCard title={t("home.modules.marketplaceTitle")} icon={<ShoppingBag size={22} color={COLORS.mintGreen} />} iconBgColor={COLORS.mintGreenTint} />
                </View>
            </FadeInSlide>
        </ScreenWrapper>
    );
}

const styles = StyleSheet.create({
    container: {
        paddingTop: SPACING.md,
        paddingBottom: SPACING.xl,
    },
    header: {
        flexDirection: "row",
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: SPACING.md,
        marginBottom: SPACING.md,
    },
    headerText: {
        flex: 1,
    },
    greetingSmall: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "600",
        color: COLORS.textSecondary,
        marginBottom: 2,
    },
    farmerName: {
        fontSize: FONT_SIZES.xxl,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    yearBadge: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.xs,
        backgroundColor: COLORS.primaryTint,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 3,
        borderRadius: RADIUS.pill,
        alignSelf: "flex-start",
        marginTop: SPACING.xs,
    },
    yearBadgeText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.primary,
    },
    sectionLabel: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textSecondary,
        marginTop: SPACING.lg,
        marginBottom: SPACING.sm + 2,
    },
    gridRow: {
        flexDirection: "row",
        gap: SPACING.md,
        marginBottom: SPACING.sm + 2,
    },
});
