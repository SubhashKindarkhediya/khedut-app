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

    return (
        <ScalePressable onPress={onPress} activeScale={0.98}>
            <View style={styles.card}>
                <View style={styles.topRow}>
                    <View style={[styles.iconBox, { backgroundColor: wagePalette.bg }]}>
                        <HardHat size={20} color={wagePalette.text} />
                    </View>

                    <View style={styles.titleCol}>
                        <Text style={styles.workTitle} numberOfLines={1}>
                            {labour.workTitle}
                        </Text>
                        <Text style={styles.metaDateLine} numberOfLines={1}>
                            {formatDisplayDate(labour.workDate)} • {t(`labours.wageTypes.${labour.wageType}`)}
                        </Text>
                    </View>

                    <View style={[styles.statusPill, { backgroundColor: statusPalette.bg }]}>
                        <Text style={[styles.statusText, { color: statusPalette.text }]}>{t(`expenses.statuses.${labour.paymentStatus}`)}</Text>
                    </View>
                </View>

                <View style={styles.tagsRow}>
                    {labour.workerCount > 0 ? (
                        <View style={styles.tagPill}>
                            <Users size={11} color={COLORS.infoBlue} />
                            <Text style={styles.tagText}>{t("labours.workersShort", { count: labour.workerCount })}</Text>
                        </View>
                    ) : null}
                    {labour.halfDayWorkerCount && labour.halfDayWorkerCount > 0 ? (
                        <View style={[styles.tagPill, { backgroundColor: COLORS.warningTint }]}>
                            <Users size={11} color={COLORS.warning} />
                            <Text style={[styles.tagText, { color: COLORS.warning }]}>{t("labours.halfWorkersShort", { count: labour.halfDayWorkerCount })}</Text>
                        </View>
                    ) : null}
                    {labour.days && Number(labour.days) > 0 && labour.workerCount > 0 ? (
                        <View style={styles.tagPill}>
                            <Calendar size={11} color={COLORS.textSecondary} />
                            <Text style={styles.tagText}>{t("labours.daysShort", { days: Number(labour.days) })}</Text>
                        </View>
                    ) : null}
                    {labour.farm?.name ? (
                        <View style={styles.tagPill}>
                            <LandPlot size={11} color={COLORS.primary} />
                            <Text style={styles.tagText} numberOfLines={1}>
                                {labour.farm.name}
                            </Text>
                        </View>
                    ) : null}
                    {cropsSummary ? (
                        <View style={styles.tagPill}>
                            <Text style={styles.tagText} numberOfLines={1}>
                                {cropsSummary}
                            </Text>
                        </View>
                    ) : null}
                    {labour.contact?.name ? (
                        <View style={styles.tagPill}>
                            <UserCheck size={11} color={COLORS.peach} />
                            <Text style={styles.tagText} numberOfLines={1}>
                                {labour.contact.name}
                            </Text>
                        </View>
                    ) : null}
                </View>

                <View style={styles.footerRow}>
                    <View style={styles.amountCol}>
                        <Text style={styles.totalAmount}>{formatRupees(labour.totalAmount)}</Text>
                        {pendingNumeric > 0 ? (
                            <Text style={styles.pendingText}>
                                {t("labours.pendingLabel")}: {formatRupees(pendingNumeric)}
                            </Text>
                        ) : null}
                    </View>

                    <View style={styles.footerRight}>
                        {pendingNumeric > 0 && onPayPress ? (
                            <Pressable
                                onPress={(e) => {
                                    e.stopPropagation();
                                    onPayPress();
                                }}
                                style={styles.payNowBtn}
                                hitSlop={6}
                            >
                                <Wallet size={13} color={COLORS.primary} />
                                <Text style={styles.payNowText}>{t("expenses.payNowBtn")}</Text>
                            </Pressable>
                        ) : null}
                        <ChevronRight size={17} color={COLORS.textMuted} />
                    </View>
                </View>
            </View>
        </ScalePressable>
    );
};

const styles = StyleSheet.create({
    card: {
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.lg,
        borderWidth: 1,
        borderColor: COLORS.border,
        padding: SPACING.md,
        marginBottom: SPACING.sm + 2,
        shadowColor: "#1F2937",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.04,
        shadowRadius: 4,
        elevation: 1,
    },
    topRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
    },
    iconBox: {
        width: 40,
        height: 40,
        borderRadius: RADIUS.md,
        alignItems: "center",
        justifyContent: "center",
    },
    titleCol: {
        flex: 1,
    },
    workTitle: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    metaDateLine: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "600",
        color: COLORS.textSecondary,
        marginTop: 2,
    },
    statusPill: {
        paddingHorizontal: 9,
        paddingVertical: 4,
        borderRadius: RADIUS.pill,
    },
    statusText: {
        fontSize: 11,
        fontWeight: "800",
    },
    tagsRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 6,
        marginTop: SPACING.sm,
    },
    tagPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: COLORS.surfaceMuted,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: RADIUS.pill,
        maxWidth: "70%",
    },
    tagText: {
        fontSize: 11,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    footerRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginTop: SPACING.sm + 2,
        paddingTop: SPACING.sm,
        borderTopWidth: 1,
        borderTopColor: COLORS.surfaceMuted,
    },
    amountCol: {
        flex: 1,
    },
    totalAmount: {
        fontSize: FONT_SIZES.lg,
        fontWeight: "900",
        color: COLORS.textPrimary,
    },
    pendingText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.danger,
        marginTop: 1,
    },
    footerRight: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    payNowBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: COLORS.primaryTint,
        borderWidth: 1,
        borderColor: COLORS.primary,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: RADIUS.pill,
    },
    payNowText: {
        fontSize: 11,
        fontWeight: "800",
        color: COLORS.primary,
    },
});
