import { router } from "expo-router";
import { Milk, ShoppingBag, Tractor, TrendingUp } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Image, StyleSheet, Text, View } from "react-native";
import { FadeInSlide, LanguageDropdown, ScreenWrapper } from "@/components/ui";
import { COLORS, FONT_SIZES, RADIUS, ROUTES, SPACING } from "@/constants";
import { GridModuleCard, HeroFarmingCard } from "@/modules/home/ModuleCard";
import { useAuthStore } from "@/store";
import { getTimeGreetingKey } from "@/utils";

const APP_LOGO = require("../../../assets/icon.png");

export default function HomeScreen() {
    const { t } = useTranslation();
    const user = useAuthStore((state) => state.user);

    const displayName = user?.name?.trim() || t("home.farmerDefaultName");
    const greetingKey = getTimeGreetingKey();

    return (
        <ScreenWrapper scrollable contentContainerStyle={styles.container}>
            <FadeInSlide delay={0} offsetY={6}>
                <View style={styles.header}>
                    <View style={styles.brandRow}>
                        <Image source={APP_LOGO} style={styles.brandLogo} resizeMode="cover" />
                        <Text style={styles.brandName} numberOfLines={1}>
                            {t("common.brandName")}
                        </Text>
                    </View>
                    <LanguageDropdown />
                </View>
            </FadeInSlide>

            <FadeInSlide delay={40} offsetY={8}>
                <View style={styles.greetingBlock}>
                    <Text style={styles.greetingSmall}>{t(greetingKey)}</Text>
                    <Text style={styles.farmerName} numberOfLines={1}>
                        {displayName}
                    </Text>
                </View>
            </FadeInSlide>

            <FadeInSlide delay={80} offsetY={16}>
                <HeroFarmingCard title={t("home.modules.farmingTitle")} description={t("home.modules.farmingDesc")} ctaLabel={t("common.open")} onPress={() => router.push(ROUTES.TABS_FARMING)} />
            </FadeInSlide>

            <FadeInSlide delay={140} offsetY={12}>
                <Text style={styles.sectionLabel}>{t("home.otherModulesTitle")}</Text>
            </FadeInSlide>

            <FadeInSlide delay={190} offsetY={16}>
                <View style={styles.gridRow}>
                    <GridModuleCard
                        title={t("home.modules.equipmentTitle")}
                        subtitle={t("home.modules.equipmentDesc")}
                        icon={<Tractor size={22} color={COLORS.equipmentPrimary} />}
                        iconBgColor={COLORS.equipmentPrimaryTint}
                        isAvailable
                        statusLabel={t("common.open")}
                        onPress={() => router.push(ROUTES.EQUIPMENT_HUB)}
                    />
                    <GridModuleCard
                        title={t("home.modules.mandiTitle")}
                        subtitle={t("home.modules.mandiDesc")}
                        icon={<TrendingUp size={21} color={COLORS.warning} />}
                        iconBgColor={COLORS.warningTint}
                        isAvailable
                        statusLabel={t("common.open")}
                        accentColor={COLORS.warning}
                        accentTint={COLORS.warningTint}
                        accentBorder="#FCD34D"
                        onPress={() => router.push(ROUTES.MANDI_HUB)}
                    />
                </View>
            </FadeInSlide>

            <FadeInSlide delay={250} offsetY={16}>
                <View style={styles.gridRow}>
                    <GridModuleCard
                        title={t("home.modules.marketplaceTitle")}
                        subtitle={t("home.modules.marketplaceDesc")}
                        icon={<ShoppingBag size={21} color={COLORS.mintGreen} />}
                        iconBgColor={COLORS.mintGreenTint}
                    />
                    <GridModuleCard title={t("home.modules.dairyTitle")} subtitle={t("home.modules.dairyDesc")} icon={<Milk size={21} color={COLORS.peach} />} iconBgColor={COLORS.peachTint} />
                </View>
            </FadeInSlide>
        </ScreenWrapper>
    );
}

const styles = StyleSheet.create({
    container: {
        paddingTop: SPACING.sm + 2,
        paddingBottom: SPACING.xl,
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: SPACING.md,
        paddingBottom: SPACING.sm + 2,
        marginBottom: SPACING.sm + 2,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.border,
    },
    brandRow: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm + 2,
    },
    brandLogo: {
        width: 44,
        height: 44,
        borderRadius: RADIUS.md,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    brandName: {
        fontSize: FONT_SIZES.lg,
        fontWeight: "800",
        color: COLORS.primary,
        flexShrink: 1,
    },
    greetingBlock: {
        marginBottom: SPACING.sm + 4,
    },
    greetingSmall: {
        fontSize: FONT_SIZES.xs + 1,
        fontWeight: "600",
        color: COLORS.textSecondary,
        marginBottom: 1,
    },
    farmerName: {
        fontSize: FONT_SIZES.xl,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    sectionLabel: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textSecondary,
        marginTop: SPACING.md + 2,
        marginBottom: SPACING.sm,
    },
    gridRow: {
        flexDirection: "row",
        gap: SPACING.sm + 4,
        marginBottom: SPACING.sm + 4,
    },
});
