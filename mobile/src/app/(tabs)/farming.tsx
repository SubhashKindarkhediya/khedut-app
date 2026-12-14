import { useMutation } from "@tanstack/react-query";
import { Sprout } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Alert, StyleSheet, Text, View } from "react-native";
import { AppButton, AppCard, ScreenWrapper } from "@/components/ui";
import { COLORS, FONT_SIZES, RADIUS, SPACING } from "@/constants";
import { farmYearService } from "@/services";
import { useAppStore } from "@/store";
import { extractApiErrorMessage, getSuggestedFarmYear } from "@/utils";

export default function FarmingScreen() {
    const { t } = useTranslation();
    const activeFarmYear = useAppStore((state) => state.activeFarmYear);
    const loadFarmYears = useAppStore((state) => state.loadFarmYears);
    const suggested = getSuggestedFarmYear();

    const createYearMutation = useMutation({
        mutationFn: async () => {
            await farmYearService.create({
                label: suggested.label,
                startDate: suggested.startDate,
                isCurrent: true,
            });
            await loadFarmYears();
        },
        onError: (error) => {
            Alert.alert(t("common.error"), extractApiErrorMessage(error));
        },
    });

    return (
        <ScreenWrapper scrollable contentContainerStyle={styles.container}>
            <AppCard style={styles.card}>
                <View style={styles.iconCircle}>
                    <Sprout size={34} color={COLORS.primary} />
                </View>
                <Text style={styles.title}>{t("placeholders.farmingTitle")}</Text>
                <Text style={styles.subtitle}>{t("placeholders.farmingSubtitle")}</Text>

                {activeFarmYear ? (
                    <View style={styles.yearBox}>
                        <Text style={styles.yearBoxLabel}>{t("placeholders.activeYearSelected")}</Text>
                        <Text style={styles.yearBoxValue}>{activeFarmYear.label}</Text>
                    </View>
                ) : (
                    <AppButton title={t("placeholders.setupFirstYear")} onPress={() => createYearMutation.mutate()} loading={createYearMutation.isPending} style={styles.btn} />
                )}
            </AppCard>
        </ScreenWrapper>
    );
}

const styles = StyleSheet.create({
    container: {
        justifyContent: "center",
    },
    card: {
        alignItems: "center",
        paddingVertical: SPACING.xl,
    },
    iconCircle: {
        width: 68,
        height: 68,
        borderRadius: RADIUS.xl,
        backgroundColor: COLORS.primaryTint,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: SPACING.md,
    },
    title: {
        fontSize: FONT_SIZES.xl,
        fontWeight: "700",
        color: COLORS.textPrimary,
        textAlign: "center",
        marginBottom: SPACING.xs,
    },
    subtitle: {
        fontSize: FONT_SIZES.md,
        color: COLORS.textSecondary,
        textAlign: "center",
        lineHeight: 22,
    },
    yearBox: {
        marginTop: SPACING.lg,
        backgroundColor: COLORS.primaryTint,
        paddingHorizontal: SPACING.lg,
        paddingVertical: SPACING.md,
        borderRadius: RADIUS.md,
        alignItems: "center",
    },
    yearBoxLabel: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.primary,
        fontWeight: "600",
    },
    yearBoxValue: {
        fontSize: FONT_SIZES.lg,
        color: COLORS.primary,
        fontWeight: "800",
        marginTop: 2,
    },
    btn: {
        marginTop: SPACING.lg,
        alignSelf: "stretch",
    },
});
