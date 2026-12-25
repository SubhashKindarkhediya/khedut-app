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
            return { bg: COLORS.primaryTint, icon: <Sprout size={20} color={COLORS.primary} /> };
        case INCOME_CATEGORY.BY_PRODUCT:
            return { bg: COLORS.mintGreenTint, icon: <Package size={20} color={COLORS.mintGreen} /> };
        case INCOME_CATEGORY.GOVT_SUBSIDY:
            return { bg: COLORS.infoBlueTint, icon: <Landmark size={20} color={COLORS.infoBlue} /> };
        case INCOME_CATEGORY.INSURANCE:
            return { bg: COLORS.peachTint, icon: <ShieldCheck size={20} color={COLORS.peach} /> };
        case INCOME_CATEGORY.RENT_OUT:
            return { bg: COLORS.accentTint, icon: <Tractor size={20} color={COLORS.warning} /> };
        default:
            return { bg: COLORS.surfaceMuted, icon: <Wallet size={20} color={COLORS.textSecondary} /> };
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

    return (
        <ScalePressable onPress={onPress} activeScale={0.98}>
            <View style={styles.card}>
                <View style={styles.topRow}>
                    <View style={[styles.iconBox, { backgroundColor: iconMeta.bg }]}>{iconMeta.icon}</View>

                    <View style={styles.titleCol}>
                        <Text style={styles.titleText} numberOfLines={1}>
                            {income.title}
                        </Text>
                        <Text style={styles.metaDateLine} numberOfLines={1}>
                            {formatDisplayDate(income.incomeDate)} • {t(`incomes.categories.${income.category}`)}
                        </Text>
                    </View>

                    <View style={[styles.statusPill, { backgroundColor: statusPalette.bg }]}>
                        <Text style={[styles.statusText, { color: statusPalette.text }]}>{t(`incomes.statuses.${income.paymentStatus}`)}</Text>
                    </View>
                </View>

                <View style={styles.tagsRow}>
                    {income.farm?.name ? (
                        <View style={styles.tagPill}>
                            <LandPlot size={11} color={COLORS.primary} />
                            <Text style={styles.tagText} numberOfLines={1}>
                                {income.farm.name}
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
                    {income.contact?.name ? (
                        <View style={styles.tagPill}>
                            <UserCheck size={11} color={COLORS.infoBlue} />
                            <Text style={styles.tagText} numberOfLines={1}>
                                {income.contact.name}
                            </Text>
                        </View>
                    ) : null}
                    {photoCount > 0 ? (
                        <View style={[styles.tagPill, { backgroundColor: COLORS.primaryTint }]}>
                            <ImageIcon size={11} color={COLORS.primary} />
                            <Text style={[styles.tagText, { color: COLORS.primary }]}>{photoCount}</Text>
                        </View>
                    ) : null}
                </View>

                <View style={styles.footerRow}>
                    <View style={styles.amountCol}>
                        <Text style={styles.totalAmount}>{formatRupees(income.totalAmount)}</Text>
                        {pendingNumeric > 0 ? (
                            <Text style={styles.pendingText}>
                                {t("incomes.pendingLabel")}: {formatRupees(pendingNumeric)}
                            </Text>
                        ) : null}
                    </View>

                    <View style={styles.footerRight}>
                        {pendingNumeric > 0 && onReceivePress ? (
                            <Pressable
                                onPress={(e) => {
                                    e.stopPropagation();
                                    onReceivePress();
                                }}
                                style={styles.receiveNowBtn}
                                hitSlop={6}
                            >
                                <Wallet size={13} color={COLORS.success} />
                                <Text style={styles.receiveNowText}>{t("incomes.receiveNowBtn")}</Text>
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
    titleText: {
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
        color: COLORS.success,
    },
    pendingText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.warning,
        marginTop: 1,
    },
    footerRight: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    receiveNowBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: COLORS.successTint,
        borderWidth: 1,
        borderColor: COLORS.success,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: RADIUS.pill,
    },
    receiveNowText: {
        fontSize: 11,
        fontWeight: "800",
        color: COLORS.success,
    },
});
