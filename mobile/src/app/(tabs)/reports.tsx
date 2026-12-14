import { BarChart3 } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import { AppCard, ScreenWrapper } from "@/components/ui";
import { COLORS, FONT_SIZES, RADIUS, SPACING } from "@/constants";

export default function ReportsScreen() {
    const { t } = useTranslation();

    return (
        <ScreenWrapper scrollable contentContainerStyle={styles.container}>
            <AppCard style={styles.card}>
                <View style={styles.iconCircle}>
                    <BarChart3 size={34} color={COLORS.primary} />
                </View>
                <Text style={styles.title}>{t("placeholders.reportsTitle")}</Text>
                <Text style={styles.subtitle}>{t("placeholders.reportsSubtitle")}</Text>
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
});
