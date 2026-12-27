import { Calendar, ChevronRight, HardHat, LandPlot, UserCheck, Users, Wallet } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ScalePressable } from "@/components/ui";
import { COLORS, EXPENSE_ALLOCATION_SCOPE, FONT_SIZES, PAYMENT_STATUS, RADIUS, SPACING, WAGE_TYPE } from "@/constants";
import type { ILabourEntry } from "@/types";
import { formatDisplayDate, formatRupees } from "@/utils";

interface ILabourCardProps {
    labour: ILabourEntry;
    onPress: () => void;
    onPayPress?: () => void;
}

const STATUS_STYLE_MAP: Record<PAYMENT_STATUS, { bg: string; text: string }> = {
    [PAYMENT_STATUS.PAID]: { bg: COLORS.successTint, text: COLORS.success },
    [PAYMENT_STATUS.PARTIAL]: { bg: COLORS.warningTint, text: COLORS.warning },
    [PAYMENT_STATUS.UNPAID]: { bg: COLORS.dangerTint, text: COLORS.danger },
};

const WAGE_BADGE_COLORS: Record<WAGE_TYPE, { bg: string; text: string }> = {
    [WAGE_TYPE.DAILY]: { bg: COLORS.infoBlueTint, text: COLORS.infoBlue },
    [WAGE_TYPE.CONTRACT]: { bg: COLORS.accentTint, text: COLORS.warning },
    [WAGE_TYPE.MONTHLY]: { bg: COLORS.mintGreenTint, text: COLORS.mintGreen },
};

export const LabourCard = ({ labour, onPress, onPayPress }: ILabourCardProps) => {
    const { t } = useTranslation();
    const statusPalette = STATUS_STYLE_MAP[labour.paymentStatus] || STATUS_STYLE_MAP[PAYMENT_STATUS.UNPAID];
    const wagePalette = WAGE_BADGE_COLORS[labour.wageType] || WAGE_BADGE_COLORS[WAGE_TYPE.DAILY];
    const pendingNumeric = Number(labour.pendingAmount || 0);

    const allocations = labour.expense?.allocations || [];
    const cropsSummary =
        labour.allocationScope === EXPENSE_ALLOCATION_SCOPE.GENERAL
            ? t("expenses.scopes.GENERAL")
            : allocations.length > 0
              ? allocations
                    .map((a) => a.crop?.cropName)
                    .filter(Boolean)
                    .slice(0, 2)
                    .join(", ") + (allocations.length > 2 ? ` +${allocations.length - 2}` : "")
              : null;

    const workerParts: string[] = [];
    if (labour.workerCount > 0) {
        workerParts.push(t("labours.workersShort", { count: labour.workerCount }));
    }
    if (labour.halfDayWorkerCount && labour.halfDayWorkerCount > 0) {
        workerParts.push(t("labours.halfWorkersShort", { count: labour.halfDayWorkerCount }));
    }
    const workersLabel = workerParts.join(" + ");
    const daysLabel = labour.days && Number(labour.days) > 0 && labour.workerCount > 0 ? t("labours.daysShort", { days: Number(labour.days) }) : null;

    const hasMetaLine = Boolean(workersLabel || daysLabel || labour.farm?.name || cropsSummary || labour.contact?.name);

    return (
        <ScalePressable onPress={onPress} activeScale={0.985}>
            <View style={styles.card}>
                <View style={styles.mainRow}>
                    <View style={[styles.iconBox, { backgroundColor: wagePalette.bg }]}>
                        <HardHat size={18} color={wagePalette.text} />
                    </View>

                    <View style={styles.contentCol}>
                        <View style={styles.lineOneRow}>
                            <Text style={styles.workTitle} numberOfLines={1}>
                                {labour.workTitle}
                            </Text>
                            <View style={styles.amountArrowGroup}>
                                <Text style={styles.totalAmount}>{formatRupees(labour.totalAmount)}</Text>
                                <ChevronRight size={15} color={COLORS.textMuted} />
                            </View>
                        </View>

                        <View style={styles.lineTwoRow}>
                            <Text style={styles.metaDateLine} numberOfLines={1}>
                                {formatDisplayDate(labour.workDate)} • {t(`labours.wageTypes.${labour.wageType}`)}
                            </Text>
                            <View style={[styles.statusPill, { backgroundColor: statusPalette.bg }]}>
                                <Text style={[styles.statusText, { color: statusPalette.text }]}>{t(`expenses.statuses.${labour.paymentStatus}`)}</Text>
                            </View>
                        </View>

                        {hasMetaLine ? (
                            <View style={styles.inlineMetaRow}>
                                {workersLabel ? (
                                    <View style={styles.inlineChip}>
                                        <Users size={11} color={COLORS.infoBlue} />
                                        <Text style={styles.inlineChipText} numberOfLines={1}>
                                            {workersLabel}
                                        </Text>
                                    </View>
                                ) : null}
                                {daysLabel ? (
                                    <View style={styles.inlineChip}>
                                        {workersLabel ? <Text style={styles.dotSep}>•</Text> : null}
                                        <Calendar size={11} color={COLORS.textSecondary} />
                                        <Text style={styles.inlineChipText}>{daysLabel}</Text>
                                    </View>
                                ) : null}
                                {labour.farm?.name ? (
                                    <View style={styles.inlineChip}>
                                        {workersLabel || daysLabel ? <Text style={styles.dotSep}>•</Text> : null}
                                        <LandPlot size={11} color={COLORS.primary} />
                                        <Text style={styles.inlineChipText} numberOfLines={1}>
                                            {labour.farm.name}
                                        </Text>
                                    </View>
                                ) : null}
                                {cropsSummary ? (
                                    <Text style={styles.inlineChipText} numberOfLines={1}>
                                        {workersLabel || daysLabel || labour.farm?.name ? "• " : ""}
                                        {cropsSummary}
                                    </Text>
                                ) : null}
                                {labour.contact?.name ? (
                                    <View style={styles.inlineChip}>
                                        {workersLabel || daysLabel || labour.farm?.name || cropsSummary ? <Text style={styles.dotSep}>•</Text> : null}
                                        <UserCheck size={11} color={COLORS.peach} />
                                        <Text style={styles.inlineChipText} numberOfLines={1}>
                                            {labour.contact.name}
                                        </Text>
                                    </View>
                                ) : null}
                            </View>
                        ) : null}
                    </View>
                </View>

                {pendingNumeric > 0 ? (
                    <View style={styles.footerRow}>
                        <Text style={styles.pendingText}>
                            {t("labours.pendingLabel")}: {formatRupees(pendingNumeric)}
                        </Text>

                        {onPayPress ? (
                            <Pressable
                                onPress={(e) => {
                                    e.stopPropagation();
                                    onPayPress();
                                }}
                                style={styles.payNowBtn}
                                hitSlop={6}
                            >
                                <Wallet size={12} color={COLORS.primary} />
                                <Text style={styles.payNowText}>{t("expenses.payNowBtn")}</Text>
                            </Pressable>
                        ) : null}
                    </View>
                ) : null}
            </View>
        </ScalePressable>
    );
};

const styles = StyleSheet.create({
    card: {
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.md + 2,
        borderWidth: 1,
        borderColor: COLORS.border,
        paddingHorizontal: SPACING.md - 2,
        paddingVertical: SPACING.sm + 1,
        marginBottom: SPACING.xs + 3,
        shadowColor: "#1F2937",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.03,
        shadowRadius: 2,
        elevation: 1,
    },
    mainRow: {
        flexDirection: "row",
        alignItems: "flex-start",
        gap: SPACING.sm + 2,
    },
    iconBox: {
        width: 36,
        height: 36,
        borderRadius: RADIUS.sm + 2,
        alignItems: "center",
        justifyContent: "center",
        marginTop: 1,
    },
    contentCol: {
        flex: 1,
        gap: 3,
    },
    lineOneRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: SPACING.sm,
    },
    workTitle: {
        flex: 1,
        fontSize: FONT_SIZES.md - 1,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    amountArrowGroup: {
        flexDirection: "row",
        alignItems: "center",
        gap: 2,
    },
    totalAmount: {
        fontSize: FONT_SIZES.md,
        fontWeight: "900",
        color: COLORS.textPrimary,
    },
    lineTwoRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: SPACING.sm,
    },
    metaDateLine: {
        flex: 1,
        fontSize: 11.5,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    statusPill: {
        paddingHorizontal: 7,
        paddingVertical: 1.5,
        borderRadius: RADIUS.pill,
    },
    statusText: {
        fontSize: 10.5,
        fontWeight: "800",
    },
    inlineMetaRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 5,
        marginTop: 1,
    },
    inlineChip: {
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
        flexShrink: 1,
    },
    inlineChipText: {
        fontSize: 11.5,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    dotSep: {
        fontSize: 11,
        color: COLORS.textMuted,
    },
    footerRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginTop: SPACING.xs + 2,
        paddingTop: SPACING.xs + 2,
        borderTopWidth: 1,
        borderTopColor: COLORS.surfaceMuted,
    },
    pendingText: {
        fontSize: 12,
        fontWeight: "700",
        color: COLORS.danger,
    },
    payNowBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: COLORS.primaryTint,
        borderWidth: 1,
        borderColor: COLORS.primary,
        paddingHorizontal: 10,
        paddingVertical: 3.5,
        borderRadius: RADIUS.pill,
    },
    payNowText: {
        fontSize: 11,
        fontWeight: "800",
        color: COLORS.primary,
    },
});
