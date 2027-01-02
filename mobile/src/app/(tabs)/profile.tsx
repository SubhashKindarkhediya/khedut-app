import { useMutation } from "@tanstack/react-query";
import Constants from "expo-constants";
import { router } from "expo-router";
import { Calendar, Globe, Info, LogOut, MapPin, Pencil, Phone, Plus, User } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { AppButton, AppCard, LanguageToggle, ScreenWrapper } from "@/components/ui";
import { resolveServerFileUrl } from "@/configs/env";
import { COLORS, FONT_SIZES, RADIUS, ROUTES, SPACING } from "@/constants";
import { EditProfileModal } from "@/modules/profile/EditProfileModal";
import { farmYearService } from "@/services";
import { showErrorToast, useAppStore, useAuthStore } from "@/store";
import { extractApiErrorMessage, getSuggestedFarmYear } from "@/utils";

export default function ProfileScreen() {
    const { t } = useTranslation();
    const user = useAuthStore((state) => state.user);
    const logout = useAuthStore((state) => state.logout);
    const farmYears = useAppStore((state) => state.farmYears);
    const activeFarmYear = useAppStore((state) => state.activeFarmYear);
    const setActiveFarmYear = useAppStore((state) => state.setActiveFarmYear);
    const loadFarmYears = useAppStore((state) => state.loadFarmYears);

    const [editModalOpen, setEditModalOpen] = useState(false);

    const suggested = getSuggestedFarmYear();
    const hasSuggestedYear = farmYears.some((fy) => fy.label === suggested.label);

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
            showErrorToast(extractApiErrorMessage(error));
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
            showErrorToast(extractApiErrorMessage(error));
        },
    });

    const addressParts = [user?.village, user?.taluka, user?.district, user?.state].filter(Boolean);
    const baseAddress = addressParts.length > 0 ? addressParts.join(", ") : t("profile.notSet");
    const formattedAddress = user?.pincode && addressParts.length > 0 ? `${baseAddress} - ${user.pincode}` : user?.pincode || baseAddress;
    const resolvedPhotoUrl = resolveServerFileUrl(user?.profileImage);
    const displayName = user?.name?.trim() || t("home.farmerDefaultName");
    const appVersion = Constants.expoConfig?.version || "1.0.0";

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
            <View style={styles.headerRow}>
                <Text style={styles.pageTitle}>{t("profile.title")}</Text>
                <View style={styles.roleBadge}>
                    <Text style={styles.roleBadgeText}>{t("profile.farmerRoleBadge")}</Text>
                </View>
            </View>

            {/* Profile Summary Hero Card */}
            <AppCard style={styles.heroCard}>
                <View style={styles.profileTopRow}>
                    <Pressable onPress={() => setEditModalOpen(true)} style={styles.avatarWrap}>
                        <View style={styles.avatar}>
                            {resolvedPhotoUrl ? (
                                <Image source={{ uri: resolvedPhotoUrl }} style={styles.avatarImg} resizeMode="cover" />
                            ) : displayName ? (
                                <Text style={styles.avatarInitial}>{displayName.charAt(0).toUpperCase()}</Text>
                            ) : (
                                <User size={28} color={COLORS.primary} />
                            )}
                        </View>
                    </Pressable>

                    <View style={styles.profileCopy}>
                        <Text style={styles.name} numberOfLines={2}>
                            {displayName}
                        </Text>
                        <View style={styles.infoRow}>
                            <Phone size={14} color={COLORS.primary} />
                            <Text style={styles.phoneText}>
                                {user?.countryCode || "+91"} {user?.phone || "-"}
                            </Text>
                        </View>
                    </View>

                    <Pressable onPress={() => setEditModalOpen(true)} style={styles.editPill} hitSlop={6}>
                        <Pencil size={14} color={COLORS.primary} />
                        <Text style={styles.editPillText}>{t("profile.editBtn")}</Text>
                    </Pressable>
                </View>

                <View style={styles.addressDivider} />

                <View style={styles.addressRow}>
                    <View style={styles.addressIconWrap}>
                        <MapPin size={15} color={COLORS.primary} />
                    </View>
                    <View style={styles.addressTextCol}>
                        <Text style={styles.addressLabel}>{t("profile.location")}</Text>
                        <Text style={styles.addressValue}>{formattedAddress}</Text>
                    </View>
                </View>
            </AppCard>

            {/* Language Preference Card */}
            <AppCard style={styles.card}>
                <View style={styles.sectionHeader}>
                    <View style={[styles.sectionIconCircle, { backgroundColor: COLORS.infoBlueTint }]}>
                        <Globe size={17} color={COLORS.infoBlue} />
                    </View>
                    <Text style={styles.sectionTitle}>{t("common.changeLanguage")}</Text>
                </View>
                <View style={styles.langRow}>
                    <LanguageToggle />
                </View>
            </AppCard>

            {/* Farm Years Management Card */}
            <AppCard style={styles.card}>
                <View style={styles.sectionHeader}>
                    <View style={[styles.sectionIconCircle, { backgroundColor: COLORS.primaryTint }]}>
                        <Calendar size={17} color={COLORS.primary} />
                    </View>
                    <View style={styles.sectionHeaderCopy}>
                        <Text style={styles.sectionTitle}>{t("profile.farmYearsTitle")}</Text>
                        <Text style={styles.sectionSub}>{t("profile.farmYearsSub")}</Text>
                    </View>
                </View>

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
                                    <View style={styles.yearLeft}>
                                        <Text style={[styles.yearLabel, isSelected && styles.yearLabelSelected]}>{fy.label}</Text>
                                        {isSelected ? (
                                            <View style={styles.viewingBadge}>
                                                <Text style={styles.viewingBadgeText}>{t("profile.viewingBadge")}</Text>
                                            </View>
                                        ) : null}
                                    </View>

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
                ) : null}

                {!hasSuggestedYear ? (
                    <AppButton
                        title={t("profile.createSuggestedYear", { label: suggested.label })}
                        icon={<Plus size={16} color={COLORS.primary} />}
                        onPress={() => createSuggestedYearMutation.mutate()}
                        loading={createSuggestedYearMutation.isPending}
                        variant="outline"
                        style={styles.createYearBtn}
                    />
                ) : null}
            </AppCard>

            {/* App Info & Logout */}
            <AppCard style={styles.card}>
                <View style={styles.infoMetaRow}>
                    <View style={styles.infoMetaLeft}>
                        <Info size={16} color={COLORS.textSecondary} />
                        <Text style={styles.infoMetaLabel}>{t("profile.appVersionLabel")}</Text>
                    </View>
                    <Text style={styles.infoMetaValue}>v{appVersion}</Text>
                </View>
            </AppCard>

            <AppButton title={t("common.logout")} onPress={handleLogout} variant="danger" icon={<LogOut size={18} color={COLORS.textOnPrimary} />} />

            <EditProfileModal visible={editModalOpen} onClose={() => setEditModalOpen(false)} />
        </ScreenWrapper>
    );
}

const styles = StyleSheet.create({
    container: {
        paddingTop: SPACING.md,
        paddingBottom: SPACING.xxl,
    },
    headerRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingBottom: SPACING.sm + 2,
        marginBottom: SPACING.md,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.border,
    },
    pageTitle: {
        fontSize: FONT_SIZES.xl,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    roleBadge: {
        backgroundColor: COLORS.primaryTint,
        paddingHorizontal: SPACING.md,
        paddingVertical: 5,
        borderRadius: RADIUS.pill,
    },
    roleBadgeText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.primary,
    },
    heroCard: {
        marginBottom: SPACING.md,
    },
    profileTopRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.md,
    },
    avatarWrap: {
        position: "relative",
    },
    avatar: {
        width: 64,
        height: 64,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.primaryTint,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
    },
    avatarImg: {
        width: "100%",
        height: "100%",
    },
    avatarInitial: {
        fontSize: FONT_SIZES.xl,
        fontWeight: "800",
        color: COLORS.primary,
    },
    profileCopy: {
        flex: 1,
        gap: 4,
    },
    name: {
        fontSize: FONT_SIZES.lg,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    infoRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
    },
    phoneText: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    editPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: COLORS.primaryTint,
        borderWidth: 1,
        borderColor: COLORS.primary,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.md,
        paddingVertical: 6,
    },
    editPillText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.primary,
    },
    addressDivider: {
        height: 1,
        backgroundColor: COLORS.surfaceMuted,
        marginVertical: SPACING.md,
    },
    addressRow: {
        flexDirection: "row",
        alignItems: "flex-start",
        gap: SPACING.sm,
    },
    addressIconWrap: {
        width: 30,
        height: 30,
        borderRadius: RADIUS.sm,
        backgroundColor: COLORS.primaryTint,
        alignItems: "center",
        justifyContent: "center",
    },
    addressTextCol: {
        flex: 1,
        gap: 2,
    },
    addressLabel: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    addressValue: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "600",
        color: COLORS.textPrimary,
        lineHeight: 20,
    },
    card: {
        marginBottom: SPACING.md,
    },
    sectionHeader: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
        marginBottom: SPACING.md,
    },
    sectionHeaderCopy: {
        flex: 1,
    },
    sectionIconCircle: {
        width: 32,
        height: 32,
        borderRadius: RADIUS.sm,
        alignItems: "center",
        justifyContent: "center",
    },
    sectionTitle: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    sectionSub: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        marginTop: 2,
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
    yearLeft: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
        flex: 1,
    },
    yearLabel: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    yearLabelSelected: {
        color: COLORS.primary,
        fontWeight: "800",
    },
    viewingBadge: {
        backgroundColor: COLORS.surface,
        borderWidth: 1,
        borderColor: COLORS.primaryLight,
        borderRadius: RADIUS.pill,
        paddingHorizontal: 8,
        paddingVertical: 2,
    },
    viewingBadgeText: {
        fontSize: 10,
        fontWeight: "700",
        color: COLORS.primary,
    },
    currentBadge: {
        backgroundColor: COLORS.primary,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 4,
    },
    currentBadgeText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.textOnPrimary,
    },
    makeCurrentBtn: {
        backgroundColor: COLORS.surface,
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
        marginTop: SPACING.md,
    },
    infoMetaRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    infoMetaLeft: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
    },
    infoMetaLabel: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    infoMetaValue: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
});
