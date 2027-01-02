import { Calendar, ChevronRight, Store, Tractor, Wallet } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ScalePressable } from "@/components/ui";
import { COLORS, FONT_SIZES, PAYMENT_STATUS, RADIUS, SPACING } from "@/constants";
import type { IEquipmentExpense } from "@/types";
import { formatDisplayDate, formatRupees } from "@/utils";

interface IEquipmentExpenseCardProps {
    expense: IEquipmentExpense;
    onPress: () => void;
    onPayPress?: () => void;
}

const STATUS_BADGE: Record<PAYMENT_STATUS, { bg: string; text: string }> = {
    [PAYMENT_STATUS.PAID]: { bg: COLORS.successTint, text: COLORS.success },
    [PAYMENT_STATUS.PARTIAL]: { bg: COLORS.warningTint, text: COLORS.warning },
    [PAYMENT_STATUS.UNPAID]: { bg: COLORS.dangerTint, text: COLORS.danger },
};

export const EquipmentExpenseCard = ({ expense, onPress, onPayPress }: IEquipmentExpenseCardProps) => {
    const { t } = useTranslation();
    const badge = STATUS_BADGE[expense.paymentStatus] || STATUS_BADGE[PAYMENT_STATUS.UNPAID];
    const pendingAmt = Number(expense.pendingAmount || 0);

    return (
        <ScalePressable onPress={onPress} contentStyle={styles.card}>
            <View style={styles.topRow}>
                <View style={styles.titleCol}>
                    <Text style={styles.title} numberOfLines={1}>
                        {expense.title}
                    </Text>
                    <View style={styles.metaRow}>
                        {expense.equipment?.name ? (
                            <View style={styles.metaTag}>
                                <Tractor size={11} color={COLORS.slateTagText} />
                                <Text style={styles.metaTagText} numberOfLines={1}>
                                    {expense.equipment.name}
                                </Text>
                            </View>
                        ) : null}
                        <Text style={styles.categoryTag}>{t(`equipment.expenseCategories.${expense.category}`)}</Text>
                    </View>
                </View>

                <View style={styles.amountCol}>
                    <Text style={styles.totalAmount}>{formatRupees(expense.totalAmount)}</Text>
                    <View style={[styles.statusPill, { backgroundColor: badge.bg }]}>
                        <Text style={[styles.statusText, { color: badge.text }]}>{t(`expenses.statuses.${expense.paymentStatus}`)}</Text>
                    </View>
                </View>
            </View>

            <View style={styles.bottomRow}>
                <View style={styles.detailsRow}>
                    <View style={styles.detailChip}>
                        <Calendar size={12} color={COLORS.textMuted} />
                        <Text style={styles.detailText}>{formatDisplayDate(expense.expenseDate)}</Text>
                    </View>
                    {expense.contact?.name ? (
                        <View style={styles.detailChip}>
                            <Store size={12} color={COLORS.textMuted} />
                            <Text style={styles.detailText} numberOfLines={1}>
                                {expense.contact.name}
                            </Text>
                        </View>
                    ) : null}
                </View>

                {pendingAmt > 0 && onPayPress ? (
                    <Pressable onPress={onPayPress} style={styles.payBtn} hitSlop={6}>
                        <Wallet size={12} color={COLORS.textOnPrimary} />
                        <Text style={styles.payBtnText}>{formatRupees(pendingAmt)}</Text>
                    </Pressable>
                ) : (
                    <ChevronRight size={16} color={COLORS.textMuted} />
                )}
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
        gap: SPACING.sm,
    },
    topRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "flex-start",
        gap: SPACING.sm,
    },
    titleCol: {
        flex: 1,
        gap: 4,
    },
    title: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    metaRow: {
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: SPACING.xs,
    },
    metaTag: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: COLORS.slateTagBg,
        borderRadius: RADIUS.pill,
        paddingHorizontal: 8,
        paddingVertical: 2,
    },
    metaTagText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.slateTagText,
    },
    categoryTag: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        fontWeight: "600",
    },
    amountCol: {
        alignItems: "flex-end",
        gap: 4,
    },
    totalAmount: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
        color: COLORS.danger,
    },
    statusPill: {
        borderRadius: RADIUS.pill,
        paddingHorizontal: 8,
        paddingVertical: 2,
    },
    statusText: {
        fontSize: 10,
        fontWeight: "700",
    },
    bottomRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: SPACING.sm,
    },
    detailsRow: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: SPACING.sm,
    },
    detailChip: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        maxWidth: 160,
    },
    detailText: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
    },
    payBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: COLORS.danger,
        borderRadius: RADIUS.pill,
        paddingHorizontal: 10,
        paddingVertical: 4,
    },
    payBtnText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.textOnPrimary,
    },
});
