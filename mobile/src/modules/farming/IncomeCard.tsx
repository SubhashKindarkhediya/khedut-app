import { ChevronRight, Image as ImageIcon, Landmark, LandPlot, Package, ShieldCheck, Sprout, Tractor, UserCheck, Wallet } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ScalePressable } from "@/components/ui";
import { COLORS, EXPENSE_ALLOCATION_SCOPE, FONT_SIZES, INCOME_CATEGORY, PAYMENT_STATUS, RADIUS, SPACING } from "@/constants";
import type { IIncome } from "@/types";
import { formatDisplayDate, formatRupees } from "@/utils";

interface IIncomeCardProps {
    income: IIncome;
    onPress: () => void;
    onReceivePress?: () => void;
}

const STATUS_STYLE_MAP: Record<PAYMENT_STATUS, { bg: string; text: string }> = {
    [PAYMENT_STATUS.PAID]: { bg: COLORS.successTint, text: COLORS.success },
    [PAYMENT_STATUS.PARTIAL]: { bg: COLORS.warningTint, text: COLORS.warning },
    [PAYMENT_STATUS.UNPAID]: { bg: COLORS.dangerTint, text: COLORS.danger },
};

const renderCategoryIcon = (category: INCOME_CATEGORY) => {
    switch (category) {
        case INCOME_CATEGORY.CROP_SALE:
            return { bg: COLORS.primaryTint, icon: <Sprout size={18} color={COLORS.primary} /> };
        case INCOME_CATEGORY.BY_PRODUCT:
            return { bg: COLORS.mintGreenTint, icon: <Package size={18} color={COLORS.mintGreen} /> };
        case INCOME_CATEGORY.GOVT_SUBSIDY:
            return { bg: COLORS.infoBlueTint, icon: <Landmark size={18} color={COLORS.infoBlue} /> };
        case INCOME_CATEGORY.INSURANCE:
            return { bg: COLORS.peachTint, icon: <ShieldCheck size={18} color={COLORS.peach} /> };
        case INCOME_CATEGORY.RENT_OUT:
            return { bg: COLORS.accentTint, icon: <Tractor size={18} color={COLORS.warning} /> };
        default:
            return { bg: COLORS.surfaceMuted, icon: <Wallet size={18} color={COLORS.textSecondary} /> };
    }
};

export const IncomeCard = ({ income, onPress, onReceivePress }: IIncomeCardProps) => {
    const { t } = useTranslation();
    const statusPalette = STATUS_STYLE_MAP[income.paymentStatus] || STATUS_STYLE_MAP[PAYMENT_STATUS.UNPAID];
    const iconMeta = renderCategoryIcon(income.category);
    const pendingNumeric = Number(income.pendingAmount || 0);
    const photoCount = income.attachmentUrls?.length ? income.attachmentUrls.length : income.attachmentUrl ? 1 : 0;

    const cropsSummary =
        income.allocationScope === EXPENSE_ALLOCATION_SCOPE.GENERAL
            ? t("incomes.scopes.GENERAL")
            : income.allocations && income.allocations.length > 0
              ? income.allocations
                    .map((a) => a.crop?.cropName)
                    .filter(Boolean)
                    .slice(0, 2)
                    .join(", ") + (income.allocations.length > 2 ? ` +${income.allocations.length - 2}` : "")
              : null;

    const hasMetaLine = Boolean(income.farm?.name || cropsSummary || income.contact?.name || photoCount > 0);

    return (
        <ScalePressable onPress={onPress} activeScale={0.985}>
            <View style={styles.card}>
                <View style={styles.mainRow}>
                    <View style={[styles.iconBox, { backgroundColor: iconMeta.bg }]}>{iconMeta.icon}</View>

                    <View style={styles.contentCol}>
                        <View style={styles.lineOneRow}>
                            <Text style={styles.titleText} numberOfLines={1}>
                                {income.title}
                            </Text>
                            <View style={styles.amountArrowGroup}>
                                <Text style={styles.totalAmount}>{formatRupees(income.totalAmount)}</Text>
                                <ChevronRight size={15} color={COLORS.textMuted} />
                            </View>
                        </View>

                        <View style={styles.lineTwoRow}>
                            <Text style={styles.metaDateLine} numberOfLines={1}>
                                {formatDisplayDate(income.incomeDate)} • {t(`incomes.categories.${income.category}`)}
                            </Text>
                            <View style={[styles.statusPill, { backgroundColor: statusPalette.bg }]}>
                                <Text style={[styles.statusText, { color: statusPalette.text }]}>{t(`incomes.statuses.${income.paymentStatus}`)}</Text>
                            </View>
                        </View>

                        {hasMetaLine ? (
                            <View style={styles.inlineMetaRow}>
                                {income.farm?.name ? (
                                    <View style={styles.inlineChip}>
                                        <LandPlot size={11} color={COLORS.primary} />
                                        <Text style={styles.inlineChipText} numberOfLines={1}>
                                            {income.farm.name}
                                        </Text>
                                    </View>
                                ) : null}
                                {cropsSummary ? (
                                    <Text style={styles.inlineChipText} numberOfLines={1}>
                                        {income.farm?.name ? "• " : ""}
                                        {cropsSummary}
                                    </Text>
                                ) : null}
                                {income.contact?.name ? (
                                    <View style={styles.inlineChip}>
                                        {income.farm?.name || cropsSummary ? <Text style={styles.dotSep}>•</Text> : null}
                                        <UserCheck size={11} color={COLORS.infoBlue} />
                                        <Text style={styles.inlineChipText} numberOfLines={1}>
                                            {income.contact.name}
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
                            {t("incomes.pendingLabel")}: {formatRupees(pendingNumeric)}
                        </Text>

                        {onReceivePress ? (
                            <Pressable
                                onPress={(e) => {
                                    e.stopPropagation();
                                    onReceivePress();
                                }}
                                style={styles.receiveNowBtn}
                                hitSlop={6}
                            >
                                <Wallet size={12} color={COLORS.success} />
                                <Text style={styles.receiveNowText}>{t("incomes.receiveNowBtn")}</Text>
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
    titleText: {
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
        color: COLORS.success,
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
        color: COLORS.warning,
    },
    receiveNowBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: COLORS.successTint,
        borderWidth: 1,
        borderColor: COLORS.success,
        paddingHorizontal: 10,
        paddingVertical: 3.5,
        borderRadius: RADIUS.pill,
    },
    receiveNowText: {
        fontSize: 11,
        fontWeight: "800",
        color: COLORS.success,
    },
});
