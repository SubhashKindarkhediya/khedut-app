import { useMutation } from "@tanstack/react-query";
import { router } from "expo-router";
import { LogOut, MapPin, Phone, User } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { AppButton, AppCard, LanguageToggle, ScreenWrapper } from "@/components/ui";
import { COLORS, FONT_SIZES, RADIUS, ROUTES, SPACING } from "@/constants";
import { farmYearService } from "@/services";
import { useAppStore, useAuthStore } from "@/store";
import { extractApiErrorMessage, getSuggestedFarmYear } from "@/utils";

export default function ProfileScreen() {
    const { t } = useTranslation();
    const user = useAuthStore((state) => state.user);
    const logout = useAuthStore((state) => state.logout);
    const farmYears = useAppStore((state) => state.farmYears);
    const activeFarmYear = useAppStore((state) => state.activeFarmYear);
    const setActiveFarmYear = useAppStore((state) => state.setActiveFarmYear);
    const loadFarmYears = useAppStore((state) => state.loadFarmYears);

    const suggested = getSuggestedFarmYear();

    const createSuggestedYearMutation = useMutation({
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

    const makeCurrentMutation = useMutation({
        mutationFn: async (yearId: string) => {
            const updated = await farmYearService.setCurrent(yearId);
            await loadFarmYears();
            if (updated) {
                await setActiveFarmYear(updated);
            }
        },
        onError: (error) => {
            Alert.alert(t("common.error"), extractApiErrorMessage(error));
        },
    });

    const addressParts = [user?.village, user?.taluka, user?.district, user?.state].filter(Boolean);
    const formattedAddress = addressParts.length > 0 ? addressParts.join(", ") : t("profile.notSet");

    const handleLogout = () => {
        Alert.alert(t("common.logout"), t("common.logoutConfirm"), [
            { text: t("common.no"), style: "cancel" },
            {
                text: t("common.yes"),
                style: "destructive",
                onPress: async () => {
                    await logout();
                    router.replace(ROUTES.AUTH_LOGIN);
                },
            },
        ]);
    };

    return (
        <ScreenWrapper scrollable contentContainerStyle={styles.container}>
            <Text style={styles.pageTitle}>{t("profile.title")}</Text>

            <AppCard style={styles.card}>
                <View style={styles.profileRow}>
                    <View style={styles.avatar}>
                        <User size={28} color={COLORS.primary} />
                    </View>
                    <View style={styles.profileCopy}>
                        <Text style={styles.name}>{user?.name || t("home.farmerDefaultName")}</Text>
                        <View style={styles.infoRow}>
                            <Phone size={14} color={COLORS.textSecondary} />
                            <Text style={styles.infoText}>
                                {user?.countryCode || "+91"} {user?.phone || "-"}
                            </Text>
                        </View>
                        <View style={styles.infoRow}>
                            <MapPin size={14} color={COLORS.textSecondary} />
                            <Text style={styles.infoText}>{formattedAddress}</Text>
                        </View>
                    </View>
                </View>
            </AppCard>

            <AppCard style={styles.card}>
                <Text style={styles.sectionTitle}>{t("common.changeLanguage")}</Text>
                <View style={styles.langRow}>
                    <LanguageToggle />
                </View>
            </AppCard>

            <AppCard style={styles.card}>
                <Text style={styles.sectionTitle}>{t("profile.farmYearsTitle")}</Text>
                {farmYears.length > 0 ? (
                    <View style={styles.yearList}>
                        {farmYears.map((fy) => {
                            const isSelected = activeFarmYear?.id === fy.id;
                            return (
                                <Pressable
                                    key={fy.id}
                                    onPress={() => {
                                        void setActiveFarmYear(fy);
                                    }}
                                    style={[styles.yearItem, isSelected && styles.yearItemSelected]}
                                >
                                    <Text style={[styles.yearLabel, isSelected && styles.yearLabelSelected]}>{fy.label}</Text>
                                    {fy.isCurrent ? (
                                        <View style={styles.currentBadge}>
                                            <Text style={styles.currentBadgeText}>{t("profile.currentBadge")}</Text>
                                        </View>
                                    ) : (
                                        <Pressable onPress={() => makeCurrentMutation.mutate(fy.id)} disabled={makeCurrentMutation.isPending} style={styles.makeCurrentBtn} hitSlop={6}>
                                            <Text style={styles.makeCurrentBtnText}>{t("farmYear.makeCurrentBtn")}</Text>
                                        </Pressable>
                                    )}
                                </Pressable>
                            );
                        })}
                    </View>
                ) : (
                    <AppButton
                        title={t("profile.createSuggestedYear", { label: suggested.label })}
                        onPress={() => createSuggestedYearMutation.mutate()}
                        loading={createSuggestedYearMutation.isPending}
                        variant="outline"
                        style={styles.createYearBtn}
                    />
                )}
            </AppCard>

            <AppButton title={t("common.logout")} onPress={handleLogout} variant="danger" icon={<LogOut size={18} color={COLORS.textOnPrimary} />} />
        </ScreenWrapper>
    );
}

const styles = StyleSheet.create({
    container: {
        paddingTop: SPACING.md,
        paddingBottom: SPACING.xxl,
    },
    pageTitle: {
        fontSize: FONT_SIZES.xl,
        fontWeight: "800",
        color: COLORS.textPrimary,
        marginBottom: SPACING.lg,
    },
    card: {
        marginBottom: SPACING.lg,
    },
    profileRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.md,
    },
    avatar: {
        width: 58,
        height: 58,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.primaryTint,
        alignItems: "center",
        justifyContent: "center",
    },
    profileCopy: {
        flex: 1,
        gap: SPACING.xs,
    },
    name: {
        fontSize: FONT_SIZES.lg,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    infoRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.xs,
    },
    infoText: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.textSecondary,
        flexShrink: 1,
    },
    sectionTitle: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.textPrimary,
        marginBottom: SPACING.md,
    },
    langRow: {
        alignItems: "flex-start",
    },
    yearList: {
        gap: SPACING.sm,
    },
    yearItem: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        padding: SPACING.md,
        borderRadius: RADIUS.md,
        borderWidth: 1,
        borderColor: COLORS.border,
        backgroundColor: COLORS.background,
    },
    yearItemSelected: {
        borderColor: COLORS.primary,
        backgroundColor: COLORS.primaryTint,
    },
    yearLabel: {
        fontSize: FONT_SIZES.md,
        fontWeight: "600",
        color: COLORS.textPrimary,
    },
    yearLabelSelected: {
        color: COLORS.primary,
        fontWeight: "800",
    },
    currentBadge: {
        backgroundColor: COLORS.primary,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.sm,
        paddingVertical: 2,
    },
    currentBadgeText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.textOnPrimary,
    },
    makeCurrentBtn: {
        backgroundColor: COLORS.primaryTint,
        borderWidth: 1,
        borderColor: COLORS.primary,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 4,
    },
    makeCurrentBtnText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.primary,
    },
    createYearBtn: {
        marginTop: SPACING.xs,
    },
});
