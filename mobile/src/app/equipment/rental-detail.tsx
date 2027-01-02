import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import type { TFunction } from "i18next";
import { ArrowLeft, Calendar, Edit3, MapPin, Plus, Tractor, Trash2, UserCheck, Users, Wallet } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { AppButton, AppCard, ScreenWrapper } from "@/components/ui";
import { COLORS, FONT_SIZES, PAYMENT_DIRECTION, PAYMENT_STATUS, PAYMENT_TARGET_TYPE, RADIUS, RENTAL_BILLING_UNIT, RENTAL_DRIVER_FEE_TYPE, ROUTES, SPACING, TOUCH_TARGET } from "@/constants";
import { PaymentModal } from "@/modules/farming/PaymentModal";
import { equipmentRentalService, paymentService } from "@/services";
import { showErrorToast, showSuccessToast } from "@/store";
import type { IEquipmentRental, IPayment } from "@/types";
import { extractApiErrorMessage, formatDisplayDate, formatRupees } from "@/utils";

const STATUS_BADGE: Record<PAYMENT_STATUS, { bg: string; text: string }> = {
    [PAYMENT_STATUS.PAID]: { bg: COLORS.successTint, text: COLORS.success },
    [PAYMENT_STATUS.PARTIAL]: { bg: COLORS.warningTint, text: COLORS.warning },
    [PAYMENT_STATUS.UNPAID]: { bg: COLORS.dangerTint, text: COLORS.danger },
};

const formatRentalMeasure = (t: TFunction, rental: IEquipmentRental): string => {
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

export default function EquipmentRentalDetailScreen() {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const { id } = useLocalSearchParams<{ id: string }>();

    const [paymentModalOpen, setPaymentModalOpen] = useState(false);
    const [editingPayment, setEditingPayment] = useState<IPayment | null>(null);

    const {
        data: rental,
        isLoading,
        refetch,
    } = useQuery({
        queryKey: ["equipmentRental", id],
        queryFn: () => equipmentRentalService.getById(id),
        enabled: Boolean(id),
    });

    const deleteRentalMutation = useMutation({
        mutationFn: () => equipmentRentalService.remove(id),
        onSuccess: async () => {
            await Promise.all([queryClient.invalidateQueries({ queryKey: ["equipmentRentals"] }), queryClient.invalidateQueries({ queryKey: ["equipmentReport"] })]);
            showSuccessToast(t("common.deleted"));
            router.back();
        },
        onError: (error) => {
            showErrorToast(extractApiErrorMessage(error));
        },
    });

    const deletePaymentMutation = useMutation({
        mutationFn: (paymentId: string) => paymentService.remove(paymentId),
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["equipmentRentals"] }),
                queryClient.invalidateQueries({ queryKey: ["equipmentRental", id] }),
                queryClient.invalidateQueries({ queryKey: ["equipmentReport"] }),
            ]);
            showSuccessToast(t("common.deleted"));
            void refetch();
        },
        onError: (error) => {
            showErrorToast(extractApiErrorMessage(error));
        },
    });

    const confirmDeleteRental = () => {
        Alert.alert(t("actions.delete"), t("equipment.deleteRentalConfirm", { title: rental?.workTitle || "" }), [
            { text: t("common.no"), style: "cancel" },
            { text: t("common.yes"), style: "destructive", onPress: () => deleteRentalMutation.mutate() },
        ]);
    };

    const confirmDeletePayment = (payment: IPayment) => {
        Alert.alert(t("actions.delete"), t("expenses.deletePaymentConfirm", { amount: formatRupees(payment.amount) }), [
            { text: t("common.no"), style: "cancel" },
            { text: t("common.yes"), style: "destructive", onPress: () => deletePaymentMutation.mutate(payment.id) },
        ]);
    };

    const badge = rental ? STATUS_BADGE[rental.paymentStatus] || STATUS_BADGE[PAYMENT_STATUS.UNPAID] : STATUS_BADGE[PAYMENT_STATUS.UNPAID];
    const pendingAmt = Number(rental?.pendingAmount || 0);

    return (
        <ScreenWrapper padded={false}>
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
                    <ArrowLeft size={22} color={COLORS.textPrimary} />
                </Pressable>
                <Text style={styles.headerTitle} numberOfLines={1}>
                    {t("equipment.rentalDetailTitle")}
                </Text>
                {rental ? (
                    <View style={styles.headerActions}>
                        <Pressable onPress={() => router.push({ pathname: ROUTES.EQUIPMENT_RENTAL_FORM, params: { id: rental.id } })} style={styles.headerIconBtn} hitSlop={6}>
                            <Edit3 size={18} color={COLORS.equipmentPrimary} />
                        </Pressable>
                        <Pressable onPress={confirmDeleteRental} style={[styles.headerIconBtn, styles.headerDeleteBtn]} hitSlop={6}>
                            <Trash2 size={18} color={COLORS.danger} />
                        </Pressable>
                    </View>
                ) : null}
            </View>

            {isLoading || !rental ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={COLORS.equipmentPrimary} />
                </View>
            ) : (
                <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
                    <AppCard style={styles.heroCard}>
                        <View style={styles.heroTop}>
                            <Text style={styles.workTitle}>{rental.workTitle}</Text>
                            <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                                <Text style={[styles.statusText, { color: badge.text }]}>{t(`expenses.statuses.${rental.paymentStatus}`)}</Text>
                            </View>
                        </View>

                        <Text style={styles.heroTotal}>{formatRupees(rental.totalAmount)}</Text>

                        <View style={styles.amountsStrip}>
                            <View style={styles.amountCol}>
                                <Text style={styles.amountLabel}>{t("equipment.receivedAmountLabel")}</Text>
                                <Text style={[styles.amountVal, { color: COLORS.success }]}>{formatRupees(rental.receivedAmount)}</Text>
                            </View>
                            <View style={styles.amountDivider} />
                            <View style={styles.amountCol}>
                                <Text style={styles.amountLabel}>{t("equipment.pendingReceiveLabel")}</Text>
                                <Text style={[styles.amountVal, { color: pendingAmt > 0 ? COLORS.warning : COLORS.textSecondary }]}>{formatRupees(pendingAmt)}</Text>
                            </View>
                        </View>

                        {pendingAmt > 0 ? (
                            <AppButton
                                title={t("equipment.receivePaymentBtn")}
                                onPress={() => {
                                    setEditingPayment(null);
                                    setPaymentModalOpen(true);
                                }}
                                primaryColor={COLORS.equipmentPrimary}
                                icon={<Plus size={16} color={COLORS.textOnPrimary} />}
                            />
                        ) : null}
                    </AppCard>

                    <AppCard style={styles.detailsCard}>
                        {rental.equipment ? (
                            <View style={styles.detailRow}>
                                <Tractor size={16} color={COLORS.equipmentPrimary} />
                                <Text style={styles.detailLabel}>{t("equipment.masterEquipments")}:</Text>
                                <Text style={styles.detailValue}>
                                    {rental.equipment.name}
                                    {rental.attachedEquipment ? ` + ${rental.attachedEquipment.name}` : ""}
                                </Text>
                            </View>
                        ) : null}

                        <View style={styles.detailRow}>
                            <Users size={16} color={COLORS.equipmentPrimary} />
                            <Text style={styles.detailLabel}>{t("equipment.partyLabel").replace(" *", "")}:</Text>
                            <Text style={styles.detailValue}>
                                {rental.partyContact?.name || "-"}
                                {rental.partyContact?.phone ? ` (${rental.partyContact.phone})` : ""}
                            </Text>
                        </View>

                        <View style={styles.detailRow}>
                            <Calendar size={16} color={COLORS.textSecondary} />
                            <Text style={styles.detailLabel}>{t("equipment.rentalDateLabel").replace(" *", "")}:</Text>
                            <Text style={styles.detailValue}>{formatDisplayDate(rental.rentalDate)}</Text>
                        </View>

                        <View style={styles.detailRow}>
                            <Wallet size={16} color={COLORS.textSecondary} />
                            <Text style={styles.detailLabel}>{t("equipment.billingUnitLabel").replace(" *", "")}:</Text>
                            <Text style={styles.detailValue}>
                                {formatRentalMeasure(t, rental)}
                                {rental.rate !== null && rental.rate !== undefined ? ` × ${formatRupees(rental.rate)}` : ""}
                            </Text>
                        </View>

                        {rental.village ? (
                            <View style={styles.detailRow}>
                                <MapPin size={16} color={COLORS.textSecondary} />
                                <Text style={styles.detailLabel}>{t("equipment.villageLabel")}:</Text>
                                <Text style={styles.detailValue}>{rental.village}</Text>
                            </View>
                        ) : null}

                        {rental.driverContact ? (
                            <View style={styles.detailRow}>
                                <UserCheck size={16} color={COLORS.infoBlue} />
                                <Text style={styles.detailLabel}>{t("equipment.metaTypes.DRIVER")}:</Text>
                                <Text style={styles.detailValue}>
                                    {rental.driverContact.name}
                                    {rental.driverFeeType !== RENTAL_DRIVER_FEE_TYPE.NONE && Number(rental.driverFeeAmount || 0) > 0 ? ` (${formatRupees(rental.driverFeeAmount)})` : ""}
                                </Text>
                            </View>
                        ) : null}

                        {rental.notes ? <Text style={styles.notesBlock}>{rental.notes}</Text> : null}
                    </AppCard>

                    <AppCard style={styles.paymentsCard}>
                        <View style={styles.paymentsHeader}>
                            <Text style={styles.sectionTitle}>{t("equipment.paymentHistoryTitle")}</Text>
                            {pendingAmt > 0 ? (
                                <Pressable
                                    onPress={() => {
                                        setEditingPayment(null);
                                        setPaymentModalOpen(true);
                                    }}
                                    hitSlop={8}
                                >
                                    <Text style={styles.addPayLink}>+ {t("actions.add")}</Text>
                                </Pressable>
                            ) : null}
                        </View>

                        {!rental.payments || rental.payments.length === 0 ? (
                            <Text style={styles.noPaymentsText}>{t("expenses.noPaymentsYet")}</Text>
                        ) : (
                            rental.payments.map((p) => (
                                <View key={p.id} style={styles.paymentRow}>
                                    <View style={styles.paymentInfo}>
                                        <Text style={styles.paymentAmount}>{formatRupees(p.amount)}</Text>
                                        <Text style={styles.paymentMeta}>
                                            {formatDisplayDate(p.paymentDate)} • {t(`expenses.paymentModes.${p.paymentMode}`)}
                                            {p.referenceNo ? ` • #${p.referenceNo}` : ""}
                                        </Text>
                                        {p.notes ? <Text style={styles.paymentNotes}>{p.notes}</Text> : null}
                                    </View>
                                    <View style={styles.paymentActions}>
                                        <Pressable
                                            onPress={() => {
                                                setEditingPayment(p);
                                                setPaymentModalOpen(true);
                                            }}
                                            style={styles.payIconBtn}
                                            hitSlop={6}
                                        >
                                            <Edit3 size={14} color={COLORS.equipmentPrimary} />
                                        </Pressable>
                                        <Pressable onPress={() => confirmDeletePayment(p)} style={styles.payIconBtn} hitSlop={6}>
                                            <Trash2 size={14} color={COLORS.danger} />
                                        </Pressable>
                                    </View>
                                </View>
                            ))
                        )}
                    </AppCard>
                </ScrollView>
            )}

            {rental ? (
                <PaymentModal
                    visible={paymentModalOpen}
                    onClose={() => {
                        setPaymentModalOpen(false);
                        setEditingPayment(null);
                    }}
                    targetType={PAYMENT_TARGET_TYPE.EQUIPMENT_RENTAL}
                    targetId={rental.id}
                    title={rental.partyContact?.name || rental.workTitle}
                    maxAmount={pendingAmt}
                    farmYearId={rental.farmYearId}
                    editingPayment={editingPayment}
                    direction={PAYMENT_DIRECTION.IN}
                    onSuccess={() => void refetch()}
                />
            ) : null}
        </ScreenWrapper>
    );
}

const styles = StyleSheet.create({
    header: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.md,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.border,
        gap: SPACING.sm,
    },
    backBtn: {
        width: TOUCH_TARGET.smallHeight,
        height: TOUCH_TARGET.smallHeight,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.surface,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    headerTitle: {
        flex: 1,
        fontSize: FONT_SIZES.lg,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    headerActions: {
        flexDirection: "row",
        gap: SPACING.xs,
    },
    headerIconBtn: {
        width: 36,
        height: 36,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.equipmentPrimaryTint,
        justifyContent: "center",
        alignItems: "center",
    },
    headerDeleteBtn: {
        backgroundColor: COLORS.dangerTint,
    },
    center: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
    },
    content: {
        padding: SPACING.md,
        paddingBottom: SPACING.xxl,
        gap: SPACING.md,
    },
    heroCard: {
        padding: SPACING.md,
        gap: SPACING.sm,
    },
    heroTop: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "flex-start",
        gap: SPACING.sm,
    },
    workTitle: {
        flex: 1,
        fontSize: FONT_SIZES.lg,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    statusBadge: {
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.sm,
        paddingVertical: 3,
    },
    statusText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
    },
    heroTotal: {
        fontSize: FONT_SIZES.xxl,
        fontWeight: "900",
        color: COLORS.textPrimary,
    },
    amountsStrip: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: COLORS.surfaceMuted,
        borderRadius: RADIUS.md,
        padding: SPACING.sm,
    },
    amountCol: {
        flex: 1,
        alignItems: "center",
        gap: 2,
    },
    amountDivider: {
        width: 1,
        height: 28,
        backgroundColor: COLORS.border,
    },
    amountLabel: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        fontWeight: "600",
    },
    amountVal: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
    },
    detailsCard: {
        padding: SPACING.md,
        gap: SPACING.sm,
    },
    detailRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.xs,
    },
    detailLabel: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.textSecondary,
        fontWeight: "600",
    },
    detailValue: {
        flex: 1,
        fontSize: FONT_SIZES.sm,
        color: COLORS.textPrimary,
        fontWeight: "700",
    },
    notesBlock: {
        marginTop: 4,
        backgroundColor: COLORS.surfaceMuted,
        padding: SPACING.sm,
        borderRadius: RADIUS.md,
        fontSize: FONT_SIZES.sm,
        color: COLORS.textSecondary,
    },
    paymentsCard: {
        padding: SPACING.md,
        gap: SPACING.sm,
    },
    paymentsHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    sectionTitle: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    addPayLink: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.equipmentPrimary,
    },
    noPaymentsText: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.textSecondary,
    },
    paymentRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        borderTopWidth: 1,
        borderTopColor: COLORS.border,
        paddingTop: SPACING.sm,
        gap: SPACING.sm,
    },
    paymentInfo: {
        flex: 1,
        gap: 2,
    },
    paymentAmount: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
        color: COLORS.success,
    },
    paymentMeta: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
    },
    paymentNotes: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textMuted,
    },
    paymentActions: {
        flexDirection: "row",
        gap: 6,
    },
    payIconBtn: {
        width: 32,
        height: 32,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.surfaceMuted,
        justifyContent: "center",
        alignItems: "center",
    },
});
