import { Redirect } from "expo-router";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { COLORS, FONT_SIZES, ROUTES, SPACING } from "@/constants";
import { useAuthStore } from "@/store";

export default function IndexScreen() {
    const { t } = useTranslation();
    const isBootstrapping = useAuthStore((state) => state.isBootstrapping);
    const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
    const user = useAuthStore((state) => state.user);

    if (isBootstrapping) {
        return (
            <View style={styles.container}>
                <Text style={styles.title}>{t("common.appName")}</Text>
                <Text style={styles.subtitle}>{t("common.appTagline")}</Text>
                <ActivityIndicator size="large" color={COLORS.primary} style={styles.spinner} />
                <Text style={styles.loadingText}>{t("common.loading")}</Text>
            </View>
        );
    }

    if (!isAuthenticated) {
        return <Redirect href={ROUTES.AUTH_LOGIN} />;
    }

    if (!user?.isProfileComplete) {
        return <Redirect href={ROUTES.AUTH_PROFILE_SETUP} />;
    }

    return <Redirect href={ROUTES.TABS_HOME} />;
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.background,
        alignItems: "center",
        justifyContent: "center",
        padding: SPACING.xl,
    },
    title: {
        fontSize: FONT_SIZES.xxl,
        fontWeight: "800",
        color: COLORS.primary,
        marginBottom: SPACING.xs,
    },
    subtitle: {
        fontSize: FONT_SIZES.md,
        color: COLORS.textSecondary,
        textAlign: "center",
    },
    spinner: {
        marginTop: SPACING.xl,
        marginBottom: SPACING.sm,
    },
    loadingText: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.textSecondary,
    },
});
