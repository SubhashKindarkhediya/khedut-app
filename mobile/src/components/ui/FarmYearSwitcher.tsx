import { useMutation } from "@tanstack/react-query";
import { Calendar, Check, ChevronDown, Plus, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { COLORS, FONT_SIZES, RADIUS, SPACING, TOUCH_TARGET } from "../../constants";
import { farmYearService } from "../../services";
import { showErrorToast, useAppStore, useAuthStore } from "../../store";
import { extractApiErrorMessage, getActivatableFarmYearOptions, getFarmYearStartYearFromDate, getFilterFarmYearSlots, type IFilterFarmYearSlot } from "../../utils";
import { AppButton } from "./AppButton";
import { AppSelect } from "./AppSelect";
import { AppToastBanner } from "./AppToast";

export const FarmYearSwitcher = () => {
    const { t } = useTranslation();
    const user = useAuthStore((state) => state.user);
    const farmYears = useAppStore((state) => state.farmYears);
    const activeFarmYear = useAppStore((state) => state.activeFarmYear);
    const setActiveFarmYear = useAppStore((state) => state.setActiveFarmYear);
    const loadFarmYears = useAppStore((state) => state.loadFarmYears);

    const [visible, setVisible] = useState(false);
    const [showActivateForm, setShowActivateForm] = useState(false);
    const [pendingFilterLabel, setPendingFilterLabel] = useState<string | null>(null);

    const calendarCurrentStartYear = useMemo(() => getFarmYearStartYearFromDate(new Date()), []);

    const filterSlots = useMemo(
        () =>
            getFilterFarmYearSlots({
                existingFarmYears: farmYears,
                joinDate: user?.createdAt,
            }),
        [farmYears, user?.createdAt],
    );

    const activateOptions = useMemo(
        () =>
            getActivatableFarmYearOptions({
                existingFarmYears: farmYears,
            }),
        [farmYears],
    );

    const [selectedActivateLabel, setSelectedActivateLabel] = useState(() => activateOptions[0]?.label || "");

    const filterSelectMutation = useMutation({
        mutationFn: async (slot: IFilterFarmYearSlot) => {
            setPendingFilterLabel(slot.label);
            if (slot.existing) {
                await setActiveFarmYear(slot.existing);
                return;
            }
            const created = await farmYearService.create({
                label: slot.label,
                startDate: slot.startDate,
                isCurrent: false,
            });
            await loadFarmYears();
            await setActiveFarmYear(created);
        },
        onSuccess: () => {
            setPendingFilterLabel(null);
            setVisible(false);
        },
        onError: (error) => {
            setPendingFilterLabel(null);
            showErrorToast(extractApiErrorMessage(error));
        },
    });

    const activateYearMutation = useMutation({
        mutationFn: async (labelToActivate: string) => {
            const matchedExisting = farmYears.find((y) => y.label.trim() === labelToActivate.trim());
            const matchedOpt = activateOptions.find((o) => o.label === labelToActivate);
            const activated = matchedExisting
                ? await farmYearService.setCurrent(matchedExisting.id)
                : await farmYearService.create({
                      label: labelToActivate,
                      startDate: matchedOpt?.startDate || `${labelToActivate.slice(0, 4)}-05-01`,
                      isCurrent: true,
                  });
            await loadFarmYears();
            if (activated) {
                await setActiveFarmYear(activated);
            }
        },
        onSuccess: () => {
            setShowActivateForm(false);
            setVisible(false);
        },
        onError: (error) => {
            showErrorToast(extractApiErrorMessage(error));
        },
    });

    const openModal = () => {
        setShowActivateForm(farmYears.length === 0);
        if (activateOptions.length > 0) {
            setSelectedActivateLabel(activateOptions[0].label);
        }
        setVisible(true);
    };

    const isViewingNonCurrent = Boolean(activeFarmYear && !activeFarmYear.isCurrent);
    const activeLabel = activeFarmYear?.label?.trim();
    const isBusy = filterSelectMutation.isPending || activateYearMutation.isPending;

    return (
        <>
            <Pressable onPress={openModal} style={[styles.pill, isViewingNonCurrent && styles.pillFiltered]}>
                <Calendar size={14} color={isViewingNonCurrent ? COLORS.accent : COLORS.primary} />
                <Text style={[styles.pillText, isViewingNonCurrent && styles.pillTextFiltered]}>{activeFarmYear ? activeFarmYear.label : t("farmYear.noYear")}</Text>
                <ChevronDown size={14} color={isViewingNonCurrent ? COLORS.accent : COLORS.primary} />
            </Pressable>

            <Modal visible={visible} transparent animationType="fade" onRequestClose={() => setVisible(false)}>
                <Pressable style={styles.backdrop} onPress={() => !isBusy && setVisible(false)}>
                    <Pressable style={styles.sheet} onPress={() => undefined}>
                        <View style={styles.sheetHeader}>
                            <Text style={styles.sheetTitle}>{t("farmYear.switchTitle")}</Text>
                            <Pressable onPress={() => !isBusy && setVisible(false)} hitSlop={8}>
                                <X size={20} color={COLORS.textSecondary} />
                            </Pressable>
                        </View>

                        <Text style={styles.filterHint}>{t("farmYear.filterHint")}</Text>

                        <FlatList
                            data={filterSlots}
                            keyExtractor={(item) => item.label}
                            style={styles.list}
                            renderItem={({ item }) => {
                                const isSelected = activeLabel === item.label;
                                const isCurrent = Boolean(item.existing?.isCurrent);
                                const isRowLoading = pendingFilterLabel === item.label && filterSelectMutation.isPending;
                                const isPast = item.startYear < calendarCurrentStartYear;
                                const isFuture = item.startYear > calendarCurrentStartYear;

                                return (
                                    <Pressable
                                        onPress={() => {
                                            if (!isBusy) {
                                                filterSelectMutation.mutate(item);
                                            }
                                        }}
                                        disabled={isBusy}
                                        style={[styles.yearRow, isSelected && styles.yearRowSelected]}
                                    >
                                        <View style={styles.yearRowLeft}>
                                            <Text style={[styles.yearLabel, isSelected && styles.yearLabelSelected]}>{item.label}</Text>
                                            {isCurrent ? (
                                                <View style={styles.badge}>
                                                    <Text style={styles.badgeText}>{t("profile.currentBadge")}</Text>
                                                </View>
                                            ) : isPast ? (
                                                <View style={styles.tagMuted}>
                                                    <Text style={styles.tagMutedText}>{t("farmYear.pastTag")}</Text>
                                                </View>
                                            ) : isFuture ? (
                                                <View style={styles.tagFuture}>
                                                    <Text style={styles.tagFutureText}>{t("farmYear.futureTag")}</Text>
                                                </View>
                                            ) : null}
                                        </View>
                                        {isRowLoading ? <ActivityIndicator size="small" color={COLORS.primary} /> : isSelected ? <Check size={18} color={COLORS.primary} /> : null}
                                    </Pressable>
                                );
                            }}
                        />

                        {activateOptions.length > 0 ? (
                            showActivateForm ? (
                                <View style={styles.createBox}>
                                    <AppSelect
                                        label={t("farmYear.activateSelectLabel")}
                                        value={selectedActivateLabel}
                                        options={activateOptions.map((opt) => ({
                                            label: opt.label,
                                            value: opt.label,
                                            ...(opt.isCurrentDefault ? { badge: t("profileSetup.currentYearTag") } : {}),
                                        }))}
                                        onChange={setSelectedActivateLabel}
                                    />
                                    <View style={styles.createActions}>
                                        {farmYears.length > 0 ? (
                                            <AppButton title={t("common.cancel")} variant="outline" onPress={() => setShowActivateForm(false)} disabled={isBusy} style={styles.halfBtn} />
                                        ) : null}
                                        <AppButton
                                            title={t("farmYear.activateBtn")}
                                            onPress={() => {
                                                if (selectedActivateLabel) {
                                                    activateYearMutation.mutate(selectedActivateLabel);
                                                }
                                            }}
                                            loading={activateYearMutation.isPending}
                                            disabled={filterSelectMutation.isPending}
                                            style={styles.halfBtn}
                                        />
                                    </View>
                                </View>
                            ) : (
                                <Pressable onPress={() => setShowActivateForm(true)} disabled={isBusy} style={styles.addTrigger}>
                                    <Plus size={18} color={COLORS.primary} />
                                    <Text style={styles.addTriggerText}>{t("farmYear.activateTrigger")}</Text>
                                </Pressable>
                            )
                        ) : null}
                    </Pressable>
                </Pressable>
                <AppToastBanner />
            </Modal>
        </>
    );
};

const styles = StyleSheet.create({
    pill: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.xs,
        backgroundColor: COLORS.primaryTint,
        borderWidth: 1,
        borderColor: COLORS.primary,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.xs + 3,
    },
    pillFiltered: {
        backgroundColor: COLORS.accentTint,
        borderColor: COLORS.accent,
    },
    pillText: {
        fontSize: FONT_SIZES.xs + 1,
        fontWeight: "700",
        color: COLORS.primary,
    },
    pillTextFiltered: {
        color: COLORS.accent,
    },
    backdrop: {
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.45)",
        justifyContent: "center",
        padding: SPACING.lg,
    },
    sheet: {
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.lg,
        padding: SPACING.lg,
        maxHeight: "80%",
    },
    sheetHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingBottom: SPACING.sm,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.border,
        marginBottom: SPACING.xs,
    },
    sheetTitle: {
        fontSize: FONT_SIZES.lg,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    filterHint: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        marginBottom: SPACING.sm,
        lineHeight: 17,
    },
    list: {
        maxHeight: 260,
    },
    yearRow: {
        minHeight: TOUCH_TARGET.smallHeight + 4,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: SPACING.md,
        borderRadius: RADIUS.md,
        marginVertical: 2,
    },
    yearRowSelected: {
        backgroundColor: COLORS.primaryTint,
    },
    yearRowLeft: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
    },
    yearLabel: {
        fontSize: FONT_SIZES.md,
        fontWeight: "600",
        color: COLORS.textPrimary,
    },
    yearLabelSelected: {
        color: COLORS.primary,
        fontWeight: "700",
    },
    badge: {
        backgroundColor: COLORS.primary,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.sm,
        paddingVertical: 2,
    },
    badgeText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.textOnPrimary,
    },
    tagMuted: {
        backgroundColor: COLORS.surfaceMuted,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.sm,
        paddingVertical: 2,
    },
    tagMutedText: {
        fontSize: 11,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    tagFuture: {
        backgroundColor: COLORS.infoBlueTint,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.sm,
        paddingVertical: 2,
    },
    tagFutureText: {
        fontSize: 11,
        fontWeight: "600",
        color: COLORS.infoBlue,
    },
    addTrigger: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: SPACING.xs,
        marginTop: SPACING.md,
        paddingVertical: SPACING.md,
        borderTopWidth: 1,
        borderTopColor: COLORS.border,
    },
    addTriggerText: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.primary,
    },
    createBox: {
        marginTop: SPACING.md,
        paddingTop: SPACING.md,
        borderTopWidth: 1,
        borderTopColor: COLORS.border,
    },
    createActions: {
        flexDirection: "row",
        gap: SPACING.sm,
    },
    halfBtn: {
        flex: 1,
    },
});
