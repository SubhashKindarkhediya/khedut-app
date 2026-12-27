import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, ClipboardList, Info } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AppButton, AppCard } from "@/components/ui";
import { COLORS, FONT_SIZES, META_APPROVAL_STATUS, META_MEMBER_TYPE, RADIUS, SPACING } from "@/constants";
import { userFarmMetaService } from "@/services";
import { showErrorToast, showSuccessToast } from "@/store";
import type { IContact, IFarm, IFarmYear, IUserFarmMeta } from "@/types";
import { extractApiErrorMessage, isFarmClosedInYear } from "@/utils";

interface IYearCarryForwardCardProps {
    targetYear: IFarmYear;
    previousYear: IFarmYear;
    farms: IFarm[];
    previousYearMetas: IUserFarmMeta[];
    contacts: IContact[];
    onCompleted: () => Promise<void> | void;
    onSkip: () => Promise<void> | void;
}

interface IFarmSelectionState {
    keepOpen: boolean;
    copyMembers: boolean;
}

export const YearCarryForwardCard = ({ targetYear, previousYear, farms, previousYearMetas, contacts, onCompleted, onSkip }: IYearCarryForwardCardProps) => {
    const { t } = useTranslation();
    const queryClient = useQueryClient();

    const contactNameById = useMemo(() => new Map(contacts.map((c) => [c.id, c.name])), [contacts]);

    const memberNamesByFarmId = useMemo(() => {
        const map = new Map<string, string[]>();
        for (const meta of previousYearMetas) {
            if (meta.status !== META_APPROVAL_STATUS.ACCEPTED || meta.isSelfMeta || meta.memberType === META_MEMBER_TYPE.OWNER) {
                continue;
            }
            const name = (meta.contactId && contactNameById.get(meta.contactId)) || t(`partnerMeta.memberTypes.${meta.memberType}`, { defaultValue: meta.memberType });
            const list = map.get(meta.farmId) || [];
            if (!list.includes(name)) {
                list.push(name);
            }
            map.set(meta.farmId, list);
        }
        return map;
    }, [previousYearMetas, contactNameById, t]);

    const [selections, setSelections] = useState<Record<string, IFarmSelectionState>>({});

    useEffect(() => {
        setSelections((prev) => {
            const next: Record<string, IFarmSelectionState> = {};
            for (const farm of farms) {
                const hasMembers = (memberNamesByFarmId.get(farm.id)?.length || 0) > 0;
                next[farm.id] = prev[farm.id] || {
                    keepOpen: !isFarmClosedInYear(farm, targetYear.id),
                    copyMembers: hasMembers,
                };
            }
            return next;
        });
    }, [farms, memberNamesByFarmId, targetYear.id]);

    const toggleKeepOpen = (farmId: string) => {
        setSelections((prev) => {
            const curr = prev[farmId] || { keepOpen: true, copyMembers: false };
            const nextOpen = !curr.keepOpen;
            const hasMembers = (memberNamesByFarmId.get(farmId)?.length || 0) > 0;
            return {
                ...prev,
                [farmId]: {
                    keepOpen: nextOpen,
                    copyMembers: nextOpen ? curr.copyMembers || hasMembers : false,
                },
            };
        });
    };

    const toggleCopyMembers = (farmId: string) => {
        setSelections((prev) => {
            const curr = prev[farmId] || { keepOpen: true, copyMembers: false };
            return {
                ...prev,
                [farmId]: {
                    keepOpen: true,
                    copyMembers: !curr.copyMembers,
                },
            };
        });
    };

    const carryForwardMutation = useMutation({
        mutationFn: () =>
            userFarmMetaService.carryForwardYear({
                sourceFarmYearId: previousYear.id,
                targetFarmYearId: targetYear.id,
                farms: farms.map((farm) => {
                    const state = selections[farm.id] || { keepOpen: true, copyMembers: false };
                    return {
                        farmId: farm.id,
                        keepOpen: state.keepOpen,
                        copyMembers: state.keepOpen && state.copyMembers,
                    };
                }),
            }),
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["farms"] }),
                queryClient.invalidateQueries({ queryKey: ["userFarmMetas"] }),
                queryClient.invalidateQueries({ queryKey: ["farmMeta"] }),
                queryClient.invalidateQueries({ queryKey: ["settlementCalculate"] }),
                queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
            ]);
            showSuccessToast(t("partnerMeta.carryForwardDoneToast", { year: targetYear.label }));
            await onCompleted();
        },
        onError: (err) => {
            showErrorToast(extractApiErrorMessage(err));
        },
    });

    if (farms.length === 0) {
        return null;
    }

    return (
        <AppCard style={styles.card}>
            <View style={styles.headerRow}>
                <View style={styles.iconWrap}>
                    <ClipboardList size={18} color={COLORS.primary} />
                </View>
                <View style={styles.headerTextCol}>
                    <Text style={styles.title}>{t("partnerMeta.carryForwardCardTitle", { year: targetYear.label })}</Text>
                    <Text style={styles.subtitle}>{t("partnerMeta.carryForwardCardSub", { prevYear: previousYear.label, year: targetYear.label })}</Text>
                </View>
            </View>

            <View style={styles.guideBox}>
                <Info size={14} color={COLORS.infoBlue} style={styles.guideIcon} />
                <Text style={styles.guideText}>{t("partnerMeta.carryForwardInstruction", { prevYear: previousYear.label })}</Text>
            </View>

            <View style={styles.list}>
                {farms.map((farm) => {
                    const state = selections[farm.id] || { keepOpen: true, copyMembers: false };
                    const memberNames = memberNamesByFarmId.get(farm.id) || [];
                    const hasMembers = memberNames.length > 0;

                    return (
                        <View key={farm.id} style={[styles.farmRow, !state.keepOpen && styles.farmRowClosed]}>
                            <Pressable onPress={() => toggleKeepOpen(farm.id)} style={styles.farmTopRow}>
                                <View style={[styles.checkBox, state.keepOpen && styles.checkBoxActive]}>{state.keepOpen ? <Check size={13} color={COLORS.textOnPrimary} /> : null}</View>
                                <View style={styles.farmNameCol}>
                                    <Text style={[styles.farmName, !state.keepOpen && styles.farmNameClosed]} numberOfLines={1}>
                                        {farm.name}
                                    </Text>
                                    <Text style={styles.farmLandSub}>{t(`farms.landTypes.${farm.landType}`)}</Text>
                                </View>
                                <View style={[styles.stateBadge, state.keepOpen ? styles.stateBadgeOpen : styles.stateBadgeClosed]}>
                                    <Text style={[styles.stateBadgeText, state.keepOpen ? styles.stateBadgeTextOpen : styles.stateBadgeTextClosed]}>
                                        {state.keepOpen ? t("partnerMeta.carryForwardStateOpen") : t("partnerMeta.carryForwardStateClosed")}
                                    </Text>
                                </View>
                            </Pressable>

                            {!state.keepOpen ? (
                                <Text style={styles.closedHint}>{t("partnerMeta.carryForwardClosedHint", { year: targetYear.label })}</Text>
                            ) : hasMembers ? (
                                <Pressable onPress={() => toggleCopyMembers(farm.id)} style={[styles.memberTogglePill, state.copyMembers && styles.memberTogglePillActive]}>
                                    <View style={[styles.miniCheck, state.copyMembers && styles.miniCheckActive]}>{state.copyMembers ? <Check size={10} color={COLORS.textOnPrimary} /> : null}</View>
                                    <Text style={[styles.memberToggleText, state.copyMembers && styles.memberToggleTextActive]} numberOfLines={2}>
                                        {state.copyMembers ? t("partnerMeta.carryForwardMembersToggle", { names: memberNames.join(", ") }) : t("partnerMeta.carryForwardSoloHint")}
                                    </Text>
                                </Pressable>
                            ) : null}
                        </View>
                    );
                })}
            </View>

            <View style={styles.actionsRow}>
                <AppButton title={t("partnerMeta.carryForwardLaterBtn")} variant="outline" onPress={() => void onSkip()} disabled={carryForwardMutation.isPending} style={styles.laterBtn} />
                <AppButton
                    title={t("partnerMeta.carryForwardSaveBtn", { year: targetYear.label })}
                    onPress={() => carryForwardMutation.mutate()}
                    loading={carryForwardMutation.isPending}
                    style={styles.saveBtn}
                />
            </View>
        </AppCard>
    );
};

const styles = StyleSheet.create({
    card: {
        marginBottom: SPACING.md,
        borderColor: COLORS.primary,
        borderWidth: 1,
        gap: SPACING.sm,
    },
    headerRow: {
        flexDirection: "row",
        alignItems: "flex-start",
        gap: SPACING.sm,
    },
    iconWrap: {
        width: 34,
        height: 34,
        borderRadius: RADIUS.md,
        backgroundColor: COLORS.primaryTint,
        alignItems: "center",
        justifyContent: "center",
    },
    headerTextCol: {
        flex: 1,
        gap: 2,
    },
    title: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
        color: COLORS.primary,
    },
    subtitle: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        lineHeight: 17,
    },
    guideBox: {
        flexDirection: "row",
        alignItems: "flex-start",
        gap: 6,
        backgroundColor: COLORS.infoBlueTint,
        borderRadius: RADIUS.sm + 2,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: SPACING.xs + 3,
    },
    guideIcon: {
        marginTop: 2,
    },
    guideText: {
        flex: 1,
        fontSize: 11.5,
        fontWeight: "600",
        color: COLORS.infoBlue,
        lineHeight: 17,
    },
    list: {
        gap: SPACING.xs + 2,
    },
    farmRow: {
        backgroundColor: COLORS.background,
        borderRadius: RADIUS.md,
        borderWidth: 1,
        borderColor: COLORS.border,
        padding: SPACING.sm,
        gap: SPACING.xs,
    },
    farmRowClosed: {
        backgroundColor: COLORS.surfaceMuted,
        opacity: 0.88,
    },
    farmTopRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
    },
    checkBox: {
        width: 20,
        height: 20,
        borderRadius: 6,
        borderWidth: 1.5,
        borderColor: COLORS.border,
        backgroundColor: COLORS.surface,
        alignItems: "center",
        justifyContent: "center",
    },
    checkBoxActive: {
        backgroundColor: COLORS.primary,
        borderColor: COLORS.primary,
    },
    farmNameCol: {
        flex: 1,
    },
    farmName: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    farmNameClosed: {
        textDecorationLine: "line-through",
        color: COLORS.textSecondary,
    },
    farmLandSub: {
        fontSize: 11,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    stateBadge: {
        paddingHorizontal: 8,
        paddingVertical: 2.5,
        borderRadius: RADIUS.pill,
    },
    stateBadgeOpen: {
        backgroundColor: COLORS.successTint,
    },
    stateBadgeClosed: {
        backgroundColor: COLORS.warningTint,
    },
    stateBadgeText: {
        fontSize: 11,
        fontWeight: "700",
    },
    stateBadgeTextOpen: {
        color: COLORS.success,
    },
    stateBadgeTextClosed: {
        color: COLORS.warning,
    },
    closedHint: {
        fontSize: 11,
        color: COLORS.warning,
        fontWeight: "600",
        paddingLeft: 28,
    },
    memberTogglePill: {
        marginLeft: 28,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        backgroundColor: COLORS.surface,
        borderWidth: 1,
        borderColor: COLORS.border,
        borderRadius: RADIUS.sm,
        paddingHorizontal: 8,
        paddingVertical: 6,
    },
    memberTogglePillActive: {
        backgroundColor: COLORS.primaryTint,
        borderColor: COLORS.primary,
    },
    miniCheck: {
        width: 15,
        height: 15,
        borderRadius: 4,
        borderWidth: 1.5,
        borderColor: COLORS.textMuted,
        alignItems: "center",
        justifyContent: "center",
    },
    miniCheckActive: {
        backgroundColor: COLORS.primary,
        borderColor: COLORS.primary,
    },
    memberToggleText: {
        flex: 1,
        fontSize: 11.5,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    memberToggleTextActive: {
        color: COLORS.primary,
        fontWeight: "700",
    },
    actionsRow: {
        flexDirection: "row",
        gap: SPACING.sm,
        marginTop: SPACING.xs,
    },
    laterBtn: {
        flex: 1,
    },
    saveBtn: {
        flex: 1.5,
    },
});
