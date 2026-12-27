import { ChevronRight, Droplets, Fuel, HardHat, Image as ImageIcon, LandPlot, Package, Receipt, Sprout, Store, Tractor, Truck, Wallet, Zap } from "lucide-react-native";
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
            return { bg: COLORS.primaryTint, icon: <Sprout size={18} color={COLORS.primary} /> };
        case EXPENSE_CATEGORY.FERTILIZER:
            return { bg: COLORS.mintGreenTint, icon: <Package size={18} color={COLORS.mintGreen} /> };
        case EXPENSE_CATEGORY.PESTICIDE:
            return { bg: COLORS.infoBlueTint, icon: <Droplets size={18} color={COLORS.infoBlue} /> };
        case EXPENSE_CATEGORY.DIESEL:
            return { bg: COLORS.peachTint, icon: <Fuel size={18} color={COLORS.peach} /> };
        case EXPENSE_CATEGORY.EQUIPMENT:
        case EXPENSE_CATEGORY.RENT:
            return { bg: COLORS.accentTint, icon: <Tractor size={18} color={COLORS.warning} /> };
        case EXPENSE_CATEGORY.LABOUR:
            return { bg: COLORS.infoBlueTint, icon: <HardHat size={18} color={COLORS.infoBlue} /> };
        case EXPENSE_CATEGORY.ELECTRICITY:
            return { bg: COLORS.warningTint, icon: <Zap size={18} color={COLORS.warning} /> };
        case EXPENSE_CATEGORY.LAND_RENT:
            return { bg: COLORS.primaryTint, icon: <LandPlot size={18} color={COLORS.primary} /> };
        case EXPENSE_CATEGORY.TRANSPORT:
            return { bg: COLORS.peachTint, icon: <Truck size={18} color={COLORS.peach} /> };
        default:
            return { bg: COLORS.surfaceMuted, icon: <Receipt size={18} color={COLORS.textSecondary} /> };
    }
};

export const ExpenseCard = ({ expense, onPress, onPayPress }: IExpenseCardProps) => {
    const { t } = useTranslation();
    const statusPalette = STATUS_STYLE_MAP[expense.paymentStatus] || STATUS_STYLE_MAP[PAYMENT_STATUS.UNPAID];
    const iconMeta = renderCategoryIcon(expense.category);
    const pendingNumeric = Number(expense.pendingAmount || 0);
    const photoCount = expense.attachmentUrls?.length ? expense.attachmentUrls.length : expense.attachmentUrl ? 1 : 0;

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

    const hasMetaLine = Boolean(
        expense.refType === EXPENSE_REF_TYPE.LABOUR || expense.refType === EXPENSE_REF_TYPE.LEASE || expense.farm?.name || cropsSummary || expense.contact?.name || photoCount > 0,
    );

    return (
        <ScalePressable onPress={onPress} activeScale={0.985}>
            <View style={styles.card}>
                <View style={styles.mainRow}>
                    <View style={[styles.iconBox, { backgroundColor: iconMeta.bg }]}>{iconMeta.icon}</View>

                    <View style={styles.contentCol}>
                        <View style={styles.lineOneRow}>
                            <Text style={styles.itemName} numberOfLines={1}>
                                {expense.itemName}
                            </Text>
                            <View style={styles.amountArrowGroup}>
                                <Text style={styles.totalAmount}>{formatRupees(expense.totalAmount)}</Text>
                                <ChevronRight size={15} color={COLORS.textMuted} />
                            </View>
                        </View>

                        <View style={styles.lineTwoRow}>
                            <Text style={styles.metaDateLine} numberOfLines={1}>
                                {formatDisplayDate(expense.expenseDate)} • {t(`expenses.categories.${expense.category}`)}
                            </Text>
                            <View style={[styles.statusPill, { backgroundColor: statusPalette.bg }]}>
                                <Text style={[styles.statusText, { color: statusPalette.text }]}>{t(`expenses.statuses.${expense.paymentStatus}`)}</Text>
                            </View>
                        </View>

                        {hasMetaLine ? (
                            <View style={styles.inlineMetaRow}>
                                {expense.refType === EXPENSE_REF_TYPE.LABOUR ? (
                                    <View style={[styles.systemBadge, { backgroundColor: COLORS.infoBlueTint }]}>
                                        <Text style={[styles.systemBadgeText, { color: COLORS.infoBlue }]}>{t("expenses.systemBadgeLabour")}</Text>
                                    </View>
                                ) : null}
                                {expense.refType === EXPENSE_REF_TYPE.LEASE ? (
                                    <View style={[styles.systemBadge, { backgroundColor: COLORS.warningTint }]}>
                                        <Text style={[styles.systemBadgeText, { color: COLORS.warning }]}>{t("expenses.systemBadgeLease")}</Text>
                                    </View>
                                ) : null}
                                {expense.farm?.name ? (
                                    <View style={styles.inlineChip}>
                                        <LandPlot size={11} color={COLORS.primary} />
                                        <Text style={styles.inlineChipText} numberOfLines={1}>
                                            {expense.farm.name}
                                        </Text>
                                    </View>
                                ) : null}
                                {cropsSummary ? (
                                    <Text style={styles.inlineChipText} numberOfLines={1}>
                                        {expense.farm?.name ? "• " : ""}
                                        {cropsSummary}
                                    </Text>
                                ) : null}
                                {expense.contact?.name ? (
                                    <View style={styles.inlineChip}>
                                        {expense.farm?.name || cropsSummary ? <Text style={styles.dotSep}>•</Text> : null}
                                        <Store size={11} color={COLORS.peach} />
                                        <Text style={styles.inlineChipText} numberOfLines={1}>
                                            {expense.contact.name}
                                        </Text>
                                    </View>
                                ) : null}
                                {photoCount > 0 ? (
                                    <View style={styles.photoCountChip}>
                                        <ImageIcon size={10} color={COLORS.primary} />
                                        <Text style={styles.photoCountText}>{photoCount}</Text>
                                    </View>
                                ) : null}
                            </View>
                        ) : null}
                    </View>
                </View>

                {pendingNumeric > 0 ? (
                    <View style={styles.footerRow}>
                        <Text style={styles.pendingText}>
                            {t("expenses.pendingLabel")}: {formatRupees(pendingNumeric)}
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
    itemName: {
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
        fontWeight: "800",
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
    systemBadge: {
        paddingHorizontal: 6,
        paddingVertical: 1,
        borderRadius: RADIUS.sm,
    },
    systemBadgeText: {
        fontSize: 10.5,
        fontWeight: "700",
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
    photoCountChip: {
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
        backgroundColor: COLORS.primaryTint,
        paddingHorizontal: 6,
        paddingVertical: 1,
        borderRadius: RADIUS.pill,
    },
    photoCountText: {
        fontSize: 10.5,
        fontWeight: "700",
        color: COLORS.primary,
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
