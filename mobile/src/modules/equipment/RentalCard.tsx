import type { TFunction } from "i18next";
import { Calendar, ChevronRight, Tractor, User, Wallet } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ScalePressable } from "@/components/ui";
import { COLORS, FONT_SIZES, PAYMENT_STATUS, RADIUS, RENTAL_BILLING_UNIT, SPACING } from "@/constants";
import type { IEquipmentRental } from "@/types";
import { formatDisplayDate, formatRupees } from "@/utils";

interface IRentalCardProps {
    rental: IEquipmentRental;
    onPress: () => void;
    onReceivePress?: () => void;
}

const STATUS_BADGE: Record<PAYMENT_STATUS, { bg: string; text: string }> = {
    [PAYMENT_STATUS.PAID]: { bg: COLORS.successTint, text: COLORS.success },
    [PAYMENT_STATUS.PARTIAL]: { bg: COLORS.warningTint, text: COLORS.warning },
    [PAYMENT_STATUS.UNPAID]: { bg: COLORS.dangerTint, text: COLORS.danger },
};

const formatDurationBadge = (t: TFunction, rental: IEquipmentRental): string => {
    if (rental.billingUnit === RENTAL_BILLING_UNIT.HOUR && rental.durationMinutes && rental.durationMinutes > 0) {
        const hrs = Math.floor(rental.durationMinutes / 60);
        const mins = rental.durationMinutes % 60;
        if (hrs > 0 && mins > 0) {
            return `${hrs} ${t("equipment.hoursLabel")} ${mins} ${t("equipment.minutesLabel")}`;
        }
        if (hrs > 0) {
            return `${hrs} ${t("equipment.billingUnits.HOUR")}`;
        }
        return `${mins} ${t("equipment.minutesLabel")}`;
    }
    if (rental.qty !== null && rental.qty !== undefined) {
        return `${Number(rental.qty)} ${t(`equipment.billingUnits.${rental.billingUnit}`)}`;
    }
    return t(`equipment.billingUnits.${rental.billingUnit}`);
};

export const RentalCard = ({ rental, onPress, onReceivePress }: IRentalCardProps) => {
    const { t } = useTranslation();
    const badge = STATUS_BADGE[rental.paymentStatus] || STATUS_BADGE[PAYMENT_STATUS.UNPAID];
    const pendingAmt = Number(rental.pendingAmount || 0);

    return (
        <ScalePressable onPress={onPress} contentStyle={styles.card}>
            <View style={styles.topRow}>
                <View style={styles.titleCol}>
                    <Text style={styles.title} numberOfLines={1}>
                        {rental.workTitle}
                    </Text>
                    <View style={styles.metaRow}>
                        {rental.equipment?.name ? (
                            <View style={styles.metaTag}>
                                <Tractor size={11} color={COLORS.slateTagText} />
                                <Text style={styles.metaTagText} numberOfLines={1}>
                                    {rental.equipment.name}
                                </Text>
                            </View>
                        ) : null}
                        <Text style={styles.unitTag}>{formatDurationBadge(t, rental)}</Text>
                    </View>
                </View>

                <View style={styles.amountCol}>
                    <Text style={styles.totalAmount}>{formatRupees(rental.totalAmount)}</Text>
                    <View style={[styles.statusPill, { backgroundColor: badge.bg }]}>
                        <Text style={[styles.statusText, { color: badge.text }]}>{t(`expenses.statuses.${rental.paymentStatus}`)}</Text>
                    </View>
                </View>
            </View>

            <View style={styles.bottomRow}>
                <View style={styles.bottomLeft}>
                    <View style={styles.inlineIconText}>
                        <User size={12} color={COLORS.textMuted} />
                        <Text style={styles.subMetaText} numberOfLines={1}>
                            {rental.partyContact?.name || "-"}
                        </Text>
                    </View>
                    <View style={styles.inlineIconText}>
                        <Calendar size={12} color={COLORS.textMuted} />
                        <Text style={styles.subMetaText}>{formatDisplayDate(rental.rentalDate)}</Text>
                    </View>
                </View>

                <View style={styles.bottomRight}>
                    {pendingAmt > 0 && onReceivePress ? (
                        <Pressable
                            onPress={(e) => {
                                e.stopPropagation();
                                onReceivePress();
                            }}
                            style={styles.quickReceiveBtn}
                            hitSlop={6}
                        >
                            <Wallet size={12} color={COLORS.equipmentPrimary} />
                            <Text style={styles.quickReceiveText}>{formatRupees(pendingAmt)}</Text>
                        </Pressable>
                    ) : null}
                    <ChevronRight size={16} color={COLORS.textMuted} />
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
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.sm + 4,
        marginBottom: SPACING.sm,
    },
    topRow: {
        flexDirection: "row",
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: SPACING.sm,
    },
    titleCol: {
        flex: 1,
        gap: 4,
    },
    title: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    metaRow: {
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 6,
    },
    metaTag: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: COLORS.slateTagBg,
        paddingHorizontal: 7,
        paddingVertical: 2,
        borderRadius: RADIUS.pill,
    },
    metaTagText: {
        fontSize: 10.5,
        fontWeight: "700",
        color: COLORS.slateTagText,
    },
    unitTag: {
        fontSize: 11,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    amountCol: {
        alignItems: "flex-end",
        gap: 3,
    },
    totalAmount: {
        fontSize: FONT_SIZES.md,
        fontWeight: "900",
        color: COLORS.textPrimary,
    },
    statusPill: {
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: RADIUS.pill,
    },
    statusText: {
        fontSize: 10,
        fontWeight: "800",
    },
    bottomRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginTop: SPACING.xs + 2,
    },
    bottomLeft: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.md,
    },
    inlineIconText: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        flexShrink: 1,
    },
    subMetaText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    bottomRight: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.xs,
    },
    quickReceiveBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: COLORS.equipmentPrimarySoft,
        borderWidth: 1,
        borderColor: COLORS.equipmentPrimaryBorder,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: RADIUS.pill,
    },
    quickReceiveText: {
        fontSize: 11,
        fontWeight: "800",
        color: COLORS.equipmentPrimary,
    },
});
