import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { ArrowLeft, ChevronRight, MapPin, Phone, Plus, Search, UserCheck, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import {
    AppButton,
    AppCard,
    AppInput,
    BottomSheetModal,
    FadeInSlide,
    FarmYearSwitcher,
    PhoneContactPicker,
    ScalePressable,
    ScreenWrapper,
    ViewingOldYearBanner,
    VoiceMicButton,
} from "@/components/ui";
import { COLORS, CONTACT_TYPE, DEFAULT_COUNTRY_CODE, FONT_SIZES, RADIUS, ROUTES, SPACING, TOUCH_TARGET } from "@/constants";
import { contactService, equipmentReportService } from "@/services";
import { showErrorToast, showSuccessToast, useAppStore } from "@/store";
import type { IContact, IEquipmentDriverLedgerRow } from "@/types";
import { extractApiErrorMessage, formatRupees } from "@/utils";

type TDriverFilter = "ALL" | "PAYABLE";

export default function EquipmentDriverLedgerScreen() {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const activeFarmYear = useAppStore((state) => state.activeFarmYear);

    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState<TDriverFilter>("ALL");
    const [addModalOpen, setAddModalOpen] = useState(false);
    const [newName, setNewName] = useState("");
    const [newPhone, setNewPhone] = useState("");
    const [newVillage, setNewVillage] = useState("");

    const {
        data: report,
        isLoading,
        refetch,
        isRefetching,
    } = useQuery({
        queryKey: ["equipmentReport", "driverLedger", activeFarmYear?.id],
        queryFn: () => equipmentReportService.getDriverLedger(activeFarmYear?.id ? { farmYearId: activeFarmYear.id } : undefined),
    });

    const { data: contacts = [] } = useQuery({
        queryKey: ["contacts"],
        queryFn: () => contactService.getAll(),
        enabled: addModalOpen,
    });

    const closeAddModal = () => {
        setAddModalOpen(false);
        setNewName("");
        setNewPhone("");
        setNewVillage("");
    };

    const addDriverMutation = useMutation({
        mutationFn: async () => {
            const cleanName = newName.trim();
            const cleanPhone = newPhone.trim();
            const cleanVillage = newVillage.trim();
            if (!cleanName) {
                throw new Error(t("validation.contactNameRequired"));
            }
            if (cleanPhone && !/^[6-9]\d{9}$/.test(cleanPhone)) {
                throw new Error(t("validation.phoneInvalid"));
            }
            return contactService.create({
                name: cleanName,
                phone: cleanPhone || null,
                village: cleanVillage || null,
                contactType: CONTACT_TYPE.DRIVER,
            });
        },
        onSuccess: async () => {
            await Promise.all([queryClient.invalidateQueries({ queryKey: ["contacts"] }), queryClient.invalidateQueries({ queryKey: ["equipmentReport"] })]);
            showSuccessToast(t("common.saved"));
            closeAddModal();
            void refetch();
        },
        onError: (error) => {
            const msg = error instanceof Error && !("response" in error) ? error.message : extractApiErrorMessage(error);
            showErrorToast(msg);
        },
    });

    const promoteExistingMutation = useMutation({
        mutationFn: async (contact: IContact) => {
            if (contact.contactType !== CONTACT_TYPE.DRIVER) {
                await contactService.update(contact.id, { contactType: CONTACT_TYPE.DRIVER });
            }
            return contact;
        },
        onSuccess: async (contact) => {
            await Promise.all([queryClient.invalidateQueries({ queryKey: ["contacts"] }), queryClient.invalidateQueries({ queryKey: ["equipmentReport"] })]);
            showSuccessToast(t("common.saved"));
            closeAddModal();
            void refetch();
            router.push({
                pathname: ROUTES.EQUIPMENT_DRIVER_DETAIL,
                params: { driverId: contact.id, driverName: contact.name },
            });
        },
        onError: (error) => {
            showErrorToast(extractApiErrorMessage(error));
        },
    });

    const allDrivers = report?.drivers || [];
    const payableDriversCount = useMemo(() => allDrivers.filter((d) => d.balancePayable > 0).length, [allDrivers]);

    const filteredDrivers = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return allDrivers.filter((d) => {
            if (statusFilter === "PAYABLE" && d.balancePayable <= 0) {
                return false;
            }
            if (!q) {
                return true;
            }
            return d.driverName.toLowerCase().includes(q) || (d.phone || "").toLowerCase().includes(q) || (d.village || "").toLowerCase().includes(q);
        });
    }, [allDrivers, statusFilter, searchQuery]);

    const totals = report?.totals ?? { driversCount: 0, totalEarned: 0, totalPaid: 0, totalBalancePayable: 0 };
    const hasActiveFilters = searchQuery.trim().length > 0;

    const handleOpenDriver = (driver: IEquipmentDriverLedgerRow) => {
        router.push({
            pathname: ROUTES.EQUIPMENT_DRIVER_DETAIL,
            params: {
                driverId: driver.driverContactId,
                driverName: driver.driverName,
            },
        });
    };

    return (
        <ScreenWrapper padded={false}>
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
                    <ArrowLeft size={22} color={COLORS.textPrimary} />
                </Pressable>
                <View style={styles.titleWrap}>
                    <Text style={styles.headerTitle} numberOfLines={1}>
                        {t("equipment.driverLedgerTitle")}
                    </Text>
                </View>
                <FarmYearSwitcher />
            </View>

            <ViewingOldYearBanner />

            <View style={styles.summaryStrip}>
                <View style={styles.summaryCol}>
                    <Text style={styles.summaryLabel}>{t("equipment.driverTotalEarned")}</Text>
                    <Text style={styles.summaryValue} numberOfLines={1}>
                        {formatRupees(totals.totalEarned)}
                    </Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryCol}>
                    <Text style={styles.summaryLabel}>{t("equipment.driverTotalPaid")}</Text>
                    <Text style={[styles.summaryValue, { color: COLORS.success }]} numberOfLines={1}>
                        {formatRupees(totals.totalPaid)}
                    </Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryCol}>
                    <Text style={styles.summaryLabel}>{t("equipment.driverBalancePayable")}</Text>
                    <Text style={[styles.summaryValue, { color: totals.totalBalancePayable > 0 ? COLORS.warning : COLORS.driverPurple }]} numberOfLines={1}>
                        {formatRupees(Math.abs(totals.totalBalancePayable))}
                    </Text>
                </View>
            </View>

            <View style={styles.filtersContainer}>
                <View style={styles.searchBar}>
                    <Search size={17} color={COLORS.textMuted} />
                    <TextInput value={searchQuery} onChangeText={setSearchQuery} placeholder={t("actions.search")} placeholderTextColor={COLORS.textMuted} style={styles.searchInput} />
                    {searchQuery ? (
                        <Pressable onPress={() => setSearchQuery("")} hitSlop={8}>
                            <X size={16} color={COLORS.textMuted} />
                        </Pressable>
                    ) : null}
                    <VoiceMicButton value={searchQuery} onChangeText={setSearchQuery} />
                </View>

                {allDrivers.length > 0 ? (
                    <View style={styles.statusSegmentedTrack}>
                        <Pressable onPress={() => setStatusFilter("ALL")} style={[styles.statusTab, statusFilter === "ALL" && styles.statusTabActive]}>
                            <Text style={[styles.statusTabText, statusFilter === "ALL" && styles.statusTabTextActive]} numberOfLines={1}>
                                {t("equipment.partyFilterAll", { count: allDrivers.length })}
                            </Text>
                        </Pressable>
                        <Pressable onPress={() => setStatusFilter("PAYABLE")} style={[styles.statusTab, statusFilter === "PAYABLE" && styles.statusTabActive]}>
                            <Text style={[styles.statusTabText, statusFilter === "PAYABLE" && styles.statusTabTextActive]} numberOfLines={1}>
                                {t("equipment.partyFilterPending", { count: payableDriversCount })}
                            </Text>
                        </Pressable>
                    </View>
                ) : null}
            </View>

            <View style={styles.subHeaderRow}>
                <View style={styles.countGroup}>
                    <View style={styles.countPill}>
                        <Text style={styles.countLabel}>{t("equipment.driversSub", { count: filteredDrivers.length })}</Text>
                    </View>
                    {hasActiveFilters ? (
                        <Pressable onPress={() => setSearchQuery("")} hitSlop={6}>
                            <Text style={styles.clearFiltersLink}>{t("actions.clear")}</Text>
                        </Pressable>
                    ) : null}
                </View>
                <Pressable onPress={() => setAddModalOpen(true)} style={styles.addBtn} hitSlop={6}>
                    <Plus size={16} color={COLORS.textOnPrimary} />
                    <Text style={styles.addBtnText}>{t("equipment.addDriverShortBtn")}</Text>
                </Pressable>
            </View>

            {isLoading ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={COLORS.driverPurple} />
                </View>
            ) : (
                <FlatList
                    data={filteredDrivers}
                    keyExtractor={(item) => item.driverContactId}
                    contentContainerStyle={filteredDrivers.length === 0 ? styles.emptyContainer : styles.listContent}
                    refreshing={isRefetching}
                    onRefresh={() => void refetch()}
                    showsVerticalScrollIndicator={false}
                    renderItem={({ item: driver, index }) => {
                        const balance = driver.balancePayable;
                        const balanceText =
                            balance > 0 ? formatRupees(balance) : balance < 0 ? `${t("equipment.driverAdvanceGiven")}: ${formatRupees(Math.abs(balance))}` : t("equipment.driverSettledTag");
                        const balanceColor = balance > 0 ? COLORS.warning : balance < 0 ? COLORS.infoBlue : COLORS.success;

                        return (
                            <FadeInSlide delay={Math.min(index * 35, 180)} offsetY={8}>
                                <ScalePressable onPress={() => handleOpenDriver(driver)} activeScale={0.985} contentStyle={styles.driverCard}>
                                    <View style={styles.topRow}>
                                        <View style={styles.nameGroup}>
                                            <Text style={styles.driverName} numberOfLines={1}>
                                                {driver.driverName}
                                            </Text>
                                            <View style={styles.tripsBadge}>
                                                <Text style={styles.tripsBadgeText}>{t("equipment.tripsCountBadge", { count: driver.tripsCount })}</Text>
                                            </View>
                                        </View>

                                        <View style={styles.rightCol}>
                                            <Text style={[styles.balanceAmount, { color: balanceColor }]}>{balanceText}</Text>
                                            <ChevronRight size={16} color={COLORS.textMuted} />
                                        </View>
                                    </View>

                                    <View style={styles.subInfoRow}>
                                        <Text style={styles.amountsText} numberOfLines={1}>
                                            {t("equipment.driverTotalEarned")}: {formatRupees(driver.totalEarned)} • {t("equipment.driverTotalPaid")}: {formatRupees(driver.totalPaid)}
                                        </Text>
                                    </View>

                                    {driver.village || driver.phone ? (
                                        <View style={styles.metaRow}>
                                            {driver.village ? (
                                                <View style={styles.metaChip}>
                                                    <MapPin size={11} color={COLORS.textMuted} />
                                                    <Text style={styles.metaText}>{driver.village}</Text>
                                                </View>
                                            ) : null}
                                            {driver.phone ? (
                                                <View style={styles.metaChip}>
                                                    <Phone size={11} color={COLORS.textMuted} />
                                                    <Text style={styles.metaText}>{driver.phone}</Text>
                                                </View>
                                            ) : null}
                                        </View>
                                    ) : null}
                                </ScalePressable>
                            </FadeInSlide>
                        );
                    }}
                    ListEmptyComponent={
                        <AppCard style={styles.emptyCard}>
                            <View style={styles.emptyIconBox}>
                                <UserCheck size={28} color={COLORS.driverPurple} />
                            </View>
                            <Text style={styles.emptyTitle}>{t("equipment.driversEmptyTitle")}</Text>
                            <Text style={styles.emptySub}>{t("equipment.driversEmptySub")}</Text>
                            <AppButton title={`+ ${t("equipment.addDriverShortBtn")}`} onPress={() => setAddModalOpen(true)} primaryColor={COLORS.driverPurple} />
                        </AppCard>
                    }
                />
            )}

            <BottomSheetModal visible={addModalOpen} onClose={closeAddModal} maxHeightPct="88%" showToastBanner contentStyle={styles.sheetOverride}>
                <View style={styles.modalHeader}>
                    <Text style={styles.modalTitle}>{t("equipment.addDriverBtn")}</Text>
                    <Pressable onPress={closeAddModal} hitSlop={8}>
                        <X size={20} color={COLORS.textSecondary} />
                    </Pressable>
                </View>

                <ScrollView style={styles.modalScroll} contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
                    <PhoneContactPicker
                        existingContacts={contacts}
                        onSelectExistingContact={(c) => promoteExistingMutation.mutate(c)}
                        onPick={(picked) => {
                            setNewName(picked.name);
                            setNewPhone(picked.phone);
                        }}
                    />

                    <AppInput label={t("contacts.nameLabel")} placeholder={t("equipment.driverNamePlaceholder")} value={newName} onChangeText={setNewName} enableVoice />

                    <AppInput
                        label={t("equipment.newPartyPhoneLabel")}
                        placeholder={t("contacts.phonePlaceholder")}
                        prefixText={DEFAULT_COUNTRY_CODE}
                        keyboardType="phone-pad"
                        maxLength={10}
                        value={newPhone}
                        onChangeText={(txt) => setNewPhone(txt.replace(/[^0-9]/g, ""))}
                    />

                    <AppInput label={t("equipment.villageLabel")} placeholder={t("contacts.villagePlaceholder")} value={newVillage} onChangeText={setNewVillage} enableVoice />
                </ScrollView>

                <View style={styles.modalFooter}>
                    <AppButton
                        title={t("common.save")}
                        onPress={() => addDriverMutation.mutate()}
                        loading={addDriverMutation.isPending || promoteExistingMutation.isPending}
                        primaryColor={COLORS.driverPurple}
                    />
                </View>
            </BottomSheetModal>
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
    headerTitle: {
        fontSize: FONT_SIZES.xl,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    summaryStrip: {
        flexDirection: "row",
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.md + 2,
        borderWidth: 1,
        borderColor: COLORS.border,
        marginHorizontal: SPACING.md,
        marginTop: SPACING.xs,
        marginBottom: SPACING.xs + 2,
        paddingVertical: SPACING.sm,
    },
    summaryCol: {
        flex: 1,
        alignItems: "center",
        paddingHorizontal: 4,
    },
    summaryDivider: {
        width: 1,
        backgroundColor: COLORS.surfaceMuted,
    },
    summaryLabel: {
        fontSize: 11,
        color: COLORS.textSecondary,
        fontWeight: "600",
    },
    summaryValue: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "800",
        color: COLORS.textPrimary,
        marginTop: 2,
    },
    filtersContainer: {
        paddingHorizontal: SPACING.md,
        gap: SPACING.xs + 2,
        marginBottom: SPACING.xs,
    },
    searchBar: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.md,
        borderWidth: 1,
        borderColor: COLORS.border,
        paddingHorizontal: SPACING.sm + 2,
        height: 40,
    },
    searchInput: {
        flex: 1,
        fontSize: FONT_SIZES.sm,
        color: COLORS.textPrimary,
    },
    statusSegmentedTrack: {
        flexDirection: "row",
        backgroundColor: COLORS.surfaceMuted,
        borderRadius: RADIUS.md,
        padding: 3,
    },
    statusTab: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 5.5,
        borderRadius: RADIUS.sm,
    },
    statusTabActive: {
        backgroundColor: COLORS.surface,
        shadowColor: "#1F2937",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.08,
        shadowRadius: 2,
        elevation: 2,
    },
    statusTabText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    statusTabTextActive: {
        color: COLORS.driverPurple,
        fontWeight: "800",
    },
    subHeaderRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.xs + 2,
    },
    countGroup: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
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
    clearFiltersLink: {
        fontSize: FONT_SIZES.xs + 1,
        fontWeight: "700",
        color: COLORS.driverPurple,
    },
    addBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: COLORS.driverPurple,
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.sm,
        borderRadius: RADIUS.pill,
    },
    addBtnText: {
        color: COLORS.textOnPrimary,
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
    },
    center: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
    },
    listContent: {
        paddingHorizontal: SPACING.md,
        paddingTop: SPACING.xs,
        paddingBottom: SPACING.xxl,
    },
    emptyContainer: {
        flexGrow: 1,
        justifyContent: "center",
        padding: SPACING.lg,
    },
    emptyCard: {
        padding: SPACING.lg,
        alignItems: "center",
        gap: SPACING.sm,
    },
    emptyIconBox: {
        width: 56,
        height: 56,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.driverPurpleTint,
        justifyContent: "center",
        alignItems: "center",
    },
    emptyTitle: {
        fontSize: FONT_SIZES.lg,
        fontWeight: "800",
        color: COLORS.textPrimary,
        textAlign: "center",
    },
    emptySub: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.textSecondary,
        textAlign: "center",
    },
    driverCard: {
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.md + 2,
        borderWidth: 1,
        borderColor: COLORS.border,
        paddingHorizontal: SPACING.md - 2,
        paddingVertical: SPACING.sm + 2,
        marginBottom: SPACING.xs + 3,
        gap: 4,
        shadowColor: "#1F2937",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.03,
        shadowRadius: 2,
        elevation: 1,
    },
    topRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: SPACING.sm,
    },
    nameGroup: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.xs,
        flexWrap: "wrap",
    },
    driverName: {
        fontSize: FONT_SIZES.md - 1,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    tripsBadge: {
        backgroundColor: COLORS.surfaceMuted,
        borderRadius: RADIUS.pill,
        paddingHorizontal: 7,
        paddingVertical: 1.5,
    },
    tripsBadgeText: {
        fontSize: 10.5,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    rightCol: {
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
    },
    balanceAmount: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "800",
    },
    subInfoRow: {
        flexDirection: "row",
        alignItems: "center",
    },
    amountsText: {
        fontSize: 12,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    metaRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: SPACING.sm,
        marginTop: 1,
    },
    metaChip: {
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
    },
    metaText: {
        fontSize: 11.5,
        color: COLORS.textSecondary,
    },
    sheetOverride: {
        paddingHorizontal: 0,
        paddingTop: SPACING.sm,
    },
    modalScroll: {
        flexShrink: 1,
    },
    modalHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: SPACING.md,
        paddingBottom: SPACING.sm,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.surfaceMuted,
    },
    modalTitle: {
        fontSize: FONT_SIZES.lg,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    modalBody: {
        padding: SPACING.md,
        paddingBottom: SPACING.md,
        gap: SPACING.xs,
    },
    modalFooter: {
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.sm + 2,
        borderTopWidth: 1,
        borderTopColor: COLORS.border,
        backgroundColor: COLORS.surface,
    },
});
