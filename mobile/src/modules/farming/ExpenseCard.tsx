import { ChevronRight, Droplets, Fuel, HardHat, LandPlot, Package, Receipt, Sprout, Store, Tractor, Truck, Wallet, Zap } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ScalePressable } from "@/components/ui";
import { COLORS, EXPENSE_ALLOCATION_SCOPE, EXPENSE_CATEGORY, EXPENSE_REF_TYPE, FONT_SIZES, PAYMENT_STATUS, RADIUS, SPACING } from "@/constants";
import type { IExpense } from "@/types";
import { formatDisplayDate, formatRupees } from "@/utils";

interface IExpenseCardProps {
    expense: IExpense;
    onPress: () => void;
    onPayPress?: () => void;
}

const STATUS_STYLE_MAP: Record<PAYMENT_STATUS, { bg: string; text: string }> = {
    [PAYMENT_STATUS.PAID]: { bg: COLORS.successTint, text: COLORS.success },
    [PAYMENT_STATUS.PARTIAL]: { bg: COLORS.warningTint, text: COLORS.warning },
    [PAYMENT_STATUS.UNPAID]: { bg: COLORS.dangerTint, text: COLORS.danger },
};

const renderCategoryIcon = (category: EXPENSE_CATEGORY) => {
    switch (category) {
        case EXPENSE_CATEGORY.SEED:
            return { bg: COLORS.primaryTint, icon: <Sprout size={20} color={COLORS.primary} /> };
        case EXPENSE_CATEGORY.FERTILIZER:
            return { bg: COLORS.mintGreenTint, icon: <Package size={20} color={COLORS.mintGreen} /> };
        case EXPENSE_CATEGORY.PESTICIDE:
            return { bg: COLORS.infoBlueTint, icon: <Droplets size={20} color={COLORS.infoBlue} /> };
        case EXPENSE_CATEGORY.DIESEL:
            return { bg: COLORS.peachTint, icon: <Fuel size={20} color={COLORS.peach} /> };
        case EXPENSE_CATEGORY.EQUIPMENT:
        case EXPENSE_CATEGORY.RENT:
            return { bg: COLORS.accentTint, icon: <Tractor size={20} color={COLORS.warning} /> };
        case EXPENSE_CATEGORY.LABOUR:
            return { bg: COLORS.infoBlueTint, icon: <HardHat size={20} color={COLORS.infoBlue} /> };
        case EXPENSE_CATEGORY.ELECTRICITY:
            return { bg: COLORS.warningTint, icon: <Zap size={20} color={COLORS.warning} /> };
        case EXPENSE_CATEGORY.LAND_RENT:
            return { bg: COLORS.primaryTint, icon: <LandPlot size={20} color={COLORS.primary} /> };
        case EXPENSE_CATEGORY.TRANSPORT:
            return { bg: COLORS.peachTint, icon: <Truck size={20} color={COLORS.peach} /> };
        default:
            return { bg: COLORS.surfaceMuted, icon: <Receipt size={20} color={COLORS.textSecondary} /> };
    }
};

export const ExpenseCard = ({ expense, onPress, onPayPress }: IExpenseCardProps) => {
    const { t } = useTranslation();
    const statusPalette = STATUS_STYLE_MAP[expense.paymentStatus] || STATUS_STYLE_MAP[PAYMENT_STATUS.UNPAID];
    const iconMeta = renderCategoryIcon(expense.category);
    const pendingNumeric = Number(expense.pendingAmount || 0);

    const cropsSummary =
        expense.allocationScope === EXPENSE_ALLOCATION_SCOPE.GENERAL
            ? t("expenses.scopes.GENERAL")
            : expense.allocations && expense.allocations.length > 0
              ? expense.allocations
                    .map((a) => a.crop?.cropName)
                    .filter(Boolean)
                    .slice(0, 2)
                    .join(", ") + (expense.allocations.length > 2 ? ` +${expense.allocations.length - 2}` : "")
              : null;

    return (
        <ScalePressable onPress={onPress} activeScale={0.98}>
            <View style={styles.card}>
                <View style={styles.topRow}>
                    <View style={[styles.iconBox, { backgroundColor: iconMeta.bg }]}>{iconMeta.icon}</View>

                    <View style={styles.titleCol}>
                        <Text style={styles.itemName} numberOfLines={1}>
                            {expense.itemName}
                        </Text>
                        <Text style={styles.metaDateLine} numberOfLines={1}>
                            {formatDisplayDate(expense.expenseDate)} • {t(`expenses.categories.${expense.category}`)}
                        </Text>
                    </View>

                    <View style={[styles.statusPill, { backgroundColor: statusPalette.bg }]}>
                        <Text style={[styles.statusText, { color: statusPalette.text }]}>{t(`expenses.statuses.${expense.paymentStatus}`)}</Text>
                    </View>
                </View>

                <View style={styles.tagsRow}>
                    {expense.refType === EXPENSE_REF_TYPE.LABOUR ? (
                        <View style={[styles.tagPill, { backgroundColor: COLORS.infoBlueTint }]}>
                            <Text style={[styles.tagText, { color: COLORS.infoBlue }]}>{t("expenses.systemBadgeLabour")}</Text>
                        </View>
                    ) : null}
                    {expense.refType === EXPENSE_REF_TYPE.LEASE ? (
                        <View style={[styles.tagPill, { backgroundColor: COLORS.warningTint }]}>
                            <Text style={[styles.tagText, { color: COLORS.warning }]}>{t("expenses.systemBadgeLease")}</Text>
                        </View>
                    ) : null}
                    {expense.farm?.name ? (
                        <View style={styles.tagPill}>
                            <LandPlot size={11} color={COLORS.primary} />
                            <Text style={styles.tagText} numberOfLines={1}>
                                {expense.farm.name}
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
                    {expense.contact?.name ? (
                        <View style={styles.tagPill}>
                            <Store size={11} color={COLORS.peach} />
                            <Text style={styles.tagText} numberOfLines={1}>
                                {expense.contact.name}
                            </Text>
                        </View>
                    ) : null}
                </View>

                <View style={styles.footerRow}>
                    <View style={styles.amountCol}>
                        <Text style={styles.totalAmount}>{formatRupees(expense.totalAmount)}</Text>
                        {pendingNumeric > 0 ? (
                            <Text style={styles.pendingText}>
                                {t("expenses.pendingLabel")}: {formatRupees(pendingNumeric)}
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
    itemName: {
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
        borderRadius: RADIUS.sm,
    },
    tagText: {
        fontSize: 11,
        fontWeight: "600",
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
        flexDirection: "row",
        alignItems: "baseline",
        gap: SPACING.sm,
        flex: 1,
    },
    totalAmount: {
        fontSize: FONT_SIZES.lg,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    pendingText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.danger,
    },
    footerRight: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.xs,
    },
    payNowBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        backgroundColor: COLORS.primaryTint,
        borderWidth: 1,
        borderColor: "#B7DFC2",
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: RADIUS.pill,
    },
    payNowText: {
        fontSize: 12,
        fontWeight: "800",
        color: COLORS.primary,
    },
});
