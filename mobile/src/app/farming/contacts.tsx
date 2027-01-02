import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { ArrowLeft, Plus, Search, Users, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { AppButton, AppCard, FadeInSlide, ScreenWrapper, VoiceMicButton } from "@/components/ui";
import { COLORS, COMMON_STATUS, CONTACT_TYPE, FONT_SIZES, RADIUS, ROUTES, SPACING, TOUCH_TARGET } from "@/constants";
import { ContactCard } from "@/modules/farming/ContactCard";
import { contactService } from "@/services";

const FILTER_TYPES: Array<"ALL" | CONTACT_TYPE> = [
    "ALL",
    CONTACT_TYPE.PARTNER,
    CONTACT_TYPE.LANDOWNER,
    CONTACT_TYPE.TENANT,
    CONTACT_TYPE.SHOP,
    CONTACT_TYPE.BUYER,
    CONTACT_TYPE.DRIVER,
    CONTACT_TYPE.WORKER,
    CONTACT_TYPE.OTHER,
];

export default function ContactsScreen() {
    const { t } = useTranslation();
    const [selectedType, setSelectedType] = useState<"ALL" | CONTACT_TYPE>("ALL");
    const [showArchived, setShowArchived] = useState(false);
    const [searchText, setSearchText] = useState("");

    const {
        data: contacts = [],
        isLoading,
        refetch,
        isRefetching,
    } = useQuery({
        queryKey: ["contacts"],
        queryFn: () => contactService.getAll(),
    });

    const archivedCount = useMemo(() => contacts.filter((c) => !c.isSelf && c.status === COMMON_STATUS.INACTIVE).length, [contacts]);

    const filteredContacts = useMemo(() => {
        const query = searchText.trim().toLowerCase();
        return contacts.filter((contact) => {
            if (contact.isSelf) {
                return false;
            }
            const isArchived = contact.status === COMMON_STATUS.INACTIVE;
            if (showArchived ? !isArchived : isArchived) {
                return false;
            }
            if (selectedType !== "ALL" && contact.contactType !== selectedType) {
                return false;
            }
            if (!query) {
                return true;
            }
            return contact.name.toLowerCase().includes(query) || (contact.phone || "").toLowerCase().includes(query) || (contact.village || "").toLowerCase().includes(query);
        });
    }, [contacts, searchText, selectedType, showArchived]);

    const hasActiveFilters = showArchived || selectedType !== "ALL" || searchText.trim().length > 0;

    const clearAllFilters = () => {
        setShowArchived(false);
        setSelectedType("ALL");
        setSearchText("");
    };

    const openCreateContact = () => {
        router.push({
            pathname: ROUTES.FARMING_CONTACT_FORM,
            ...(selectedType !== "ALL" ? { params: { defaultType: selectedType } } : {}),
        });
    };

    return (
        <ScreenWrapper padded={false}>
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
                    <ArrowLeft size={22} color={COLORS.textPrimary} />
                </Pressable>
                <Text style={styles.title} numberOfLines={1}>
                    {t("contacts.title")}
                </Text>
            </View>

            <View style={styles.searchWrap}>
                <View style={styles.searchBar}>
                    <Search size={17} color={COLORS.textMuted} />
                    <TextInput value={searchText} onChangeText={setSearchText} placeholder={t("contacts.searchPlaceholder")} placeholderTextColor={COLORS.textMuted} style={styles.searchInput} />
                    {searchText ? (
                        <Pressable onPress={() => setSearchText("")} hitSlop={8}>
                            <X size={16} color={COLORS.textMuted} />
                        </Pressable>
                    ) : null}
                    <VoiceMicButton value={searchText} onChangeText={setSearchText} />
                </View>

                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsScroll}>
                    {FILTER_TYPES.map((typeKey) => {
                        const isActive = !showArchived && selectedType === typeKey;
                        return (
                            <Pressable
                                key={typeKey}
                                onPress={() => {
                                    setShowArchived(false);
                                    setSelectedType(typeKey);
                                }}
                                style={[styles.filterChip, isActive && styles.filterChipActive]}
                            >
                                <Text style={[styles.filterChipText, isActive && styles.filterChipTextActive]}>{t(`contacts.types.${typeKey}`)}</Text>
                            </Pressable>
                        );
                    })}
                    {archivedCount > 0 ? (
                        <Pressable onPress={() => setShowArchived((prev) => !prev)} style={[styles.filterChip, showArchived && styles.filterChipArchivedActive]}>
                            <Text style={[styles.filterChipText, showArchived && styles.filterChipArchivedText]}>{t("contacts.archivedFilter", { count: archivedCount })}</Text>
                        </Pressable>
                    ) : null}
                </ScrollView>
            </View>

            <View style={styles.subHeaderRow}>
                <View style={styles.countGroup}>
                    <View style={styles.countPill}>
                        <Text style={styles.countLabel}>{t("khetiHub.masterContactsSub", { count: filteredContacts.length })}</Text>
                    </View>
                    {hasActiveFilters ? (
                        <Pressable onPress={clearAllFilters} style={styles.clearFilterPill} hitSlop={6}>
                            <X size={12} color={COLORS.primary} />
                            <Text style={styles.clearFilterText}>{t("actions.clear")}</Text>
                        </Pressable>
                    ) : null}
                </View>
                <Pressable onPress={openCreateContact} style={styles.addBtn}>
                    <Plus size={16} color={COLORS.textOnPrimary} />
                    <Text style={styles.addBtnText}>{t("contacts.addBtn")}</Text>
                </Pressable>
            </View>

            {isLoading ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={COLORS.primary} />
                </View>
            ) : (
                <FlatList
                    data={filteredContacts}
                    keyExtractor={(item) => item.id}
                    contentContainerStyle={styles.listContent}
                    onRefresh={() => {
                        void refetch();
                    }}
                    refreshing={isRefetching}
                    renderItem={({ item, index }) => (
                        <FadeInSlide delay={Math.min(index * 40, 200)} offsetY={10}>
                            <ContactCard
                                contact={item}
                                onPress={() =>
                                    router.push({
                                        pathname: ROUTES.FARMING_CONTACT_FORM,
                                        params: { id: item.id },
                                    })
                                }
                            />
                        </FadeInSlide>
                    )}
                    ListEmptyComponent={
                        <AppCard style={styles.emptyCard}>
                            <View style={styles.emptyIcon}>
                                <Users size={30} color={COLORS.primary} />
                            </View>
                            <Text style={styles.emptyTitle}>{t("contacts.emptyTitle")}</Text>
                            <Text style={styles.emptySubtitle}>{t("contacts.emptySubtitle")}</Text>
                            {hasActiveFilters ? (
                                <AppButton title={t("actions.clear")} variant="outline" onPress={clearAllFilters} style={styles.emptyBtn} />
                            ) : (
                                <AppButton title={t("contacts.addBtn")} onPress={openCreateContact} style={styles.emptyBtn} />
                            )}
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
    title: {
        flex: 1,
        fontSize: FONT_SIZES.xl,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    searchWrap: {
        paddingHorizontal: SPACING.md,
        gap: SPACING.xs + 2,
        marginTop: SPACING.xs,
    },
    searchBar: {
        height: 40,
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.md,
        borderWidth: 1,
        borderColor: COLORS.border,
        paddingHorizontal: SPACING.sm + 2,
    },
    searchInput: {
        flex: 1,
        fontSize: FONT_SIZES.sm,
        color: COLORS.textPrimary,
    },
    chipsScroll: {
        gap: SPACING.xs,
        paddingVertical: 2,
    },
    filterChip: {
        backgroundColor: COLORS.surface,
        borderWidth: 1,
        borderColor: COLORS.border,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.md,
        paddingVertical: 6,
    },
    filterChipActive: {
        backgroundColor: COLORS.primaryTint,
        borderColor: COLORS.primary,
    },
    filterChipArchivedActive: {
        backgroundColor: COLORS.warningTint,
        borderColor: COLORS.warning,
    },
    filterChipText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    filterChipTextActive: {
        color: COLORS.primary,
        fontWeight: "700",
    },
    filterChipArchivedText: {
        color: COLORS.warning,
        fontWeight: "700",
    },
    subHeaderRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.xs + 3,
    },
    countGroup: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.xs + 2,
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
    clearFilterPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
        backgroundColor: COLORS.primaryTint,
        paddingHorizontal: SPACING.sm,
        paddingVertical: 4,
        borderRadius: RADIUS.pill,
    },
    clearFilterText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.primary,
    },
    addBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: COLORS.primary,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.sm,
    },
    addBtnText: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textOnPrimary,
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
        flexGrow: 1,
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
        fontWeight: "700",
        color: COLORS.textPrimary,
        marginBottom: SPACING.xs,
        textAlign: "center",
    },
    emptySubtitle: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.textSecondary,
        textAlign: "center",
        marginBottom: SPACING.lg,
    },
    emptyBtn: {
        alignSelf: "stretch",
    },
});
