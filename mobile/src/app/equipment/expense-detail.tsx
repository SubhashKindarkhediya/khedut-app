import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, Calendar, Edit3, Plus, Store, Tag, Tractor, Trash2, Wallet } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { AppButton, AppCard, ScreenWrapper } from "@/components/ui";
import { resolveServerFileUrl } from "@/configs/env";
import { COLORS, FONT_SIZES, PAYMENT_DIRECTION, PAYMENT_STATUS, PAYMENT_TARGET_TYPE, RADIUS, ROUTES, SPACING, TOUCH_TARGET } from "@/constants";
import { PaymentModal } from "@/modules/farming/PaymentModal";
import { PhotoZoomModal } from "@/modules/farming/PhotoZoomModal";
import { equipmentExpenseService, paymentService } from "@/services";
import { showErrorToast, showSuccessToast } from "@/store";
import type { IPayment } from "@/types";
import { extractApiErrorMessage, formatDisplayDate, formatRupees } from "@/utils";

const STATUS_BADGE: Record<PAYMENT_STATUS, { bg: string; text: string }> = {
    [PAYMENT_STATUS.PAID]: { bg: COLORS.successTint, text: COLORS.success },
    [PAYMENT_STATUS.PARTIAL]: { bg: COLORS.warningTint, text: COLORS.warning },
    [PAYMENT_STATUS.UNPAID]: { bg: COLORS.dangerTint, text: COLORS.danger },
};

export default function EquipmentExpenseDetailScreen() {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const { id } = useLocalSearchParams<{ id: string }>();

    const [paymentModalOpen, setPaymentModalOpen] = useState(false);
    const [editingPayment, setEditingPayment] = useState<IPayment | null>(null);
    const [zoomIndex, setZoomIndex] = useState<number | null>(null);

    const {
        data: expense,
        isLoading,
        refetch,
    } = useQuery({
        queryKey: ["equipmentExpense", id],
        queryFn: () => equipmentExpenseService.getById(id),
        enabled: Boolean(id),
    });

    const deleteExpenseMutation = useMutation({
        mutationFn: () => equipmentExpenseService.remove(id),
        onSuccess: async () => {
            await Promise.all([queryClient.invalidateQueries({ queryKey: ["equipmentExpenses"] }), queryClient.invalidateQueries({ queryKey: ["equipmentReport"] })]);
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
                queryClient.invalidateQueries({ queryKey: ["equipmentExpenses"] }),
                queryClient.invalidateQueries({ queryKey: ["equipmentExpense", id] }),
                queryClient.invalidateQueries({ queryKey: ["equipmentReport"] }),
            ]);
            showSuccessToast(t("common.deleted"));
            void refetch();
        },
        onError: (error) => {
            showErrorToast(extractApiErrorMessage(error));
        },
    });

    const confirmDeleteExpense = () => {
        Alert.alert(t("actions.delete"), t("equipment.deleteExpenseConfirm", { title: expense?.title || "" }), [
            { text: t("common.no"), style: "cancel" },
            { text: t("common.yes"), style: "destructive", onPress: () => deleteExpenseMutation.mutate() },
        ]);
    };

    const confirmDeletePayment = (payment: IPayment) => {
        Alert.alert(t("actions.delete"), t("expenses.deletePaymentConfirm", { amount: formatRupees(payment.amount) }), [
            { text: t("common.no"), style: "cancel" },
            { text: t("common.yes"), style: "destructive", onPress: () => deletePaymentMutation.mutate(payment.id) },
        ]);
    };

    const badge = expense ? STATUS_BADGE[expense.paymentStatus] || STATUS_BADGE[PAYMENT_STATUS.UNPAID] : STATUS_BADGE[PAYMENT_STATUS.UNPAID];
    const pendingAmt = Number(expense?.pendingAmount || 0);
    const photos = expense?.attachmentUrls || [];

    return (
        <ScreenWrapper padded={false}>
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
                    <ArrowLeft size={22} color={COLORS.textPrimary} />
                </Pressable>
                <Text style={styles.headerTitle} numberOfLines={1}>
                    {t("equipment.expenseDetailTitle")}
                </Text>
                {expense ? (
                    <View style={styles.headerActions}>
                        <Pressable onPress={() => router.push({ pathname: ROUTES.EQUIPMENT_EXPENSE_FORM, params: { id: expense.id } })} style={styles.headerIconBtn} hitSlop={6}>
                            <Edit3 size={18} color={COLORS.equipmentPrimary} />
                        </Pressable>
                        <Pressable onPress={confirmDeleteExpense} style={[styles.headerIconBtn, styles.headerDeleteBtn]} hitSlop={6}>
                            <Trash2 size={18} color={COLORS.danger} />
                        </Pressable>
                    </View>
                ) : null}
            </View>

            {isLoading || !expense ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={COLORS.equipmentPrimary} />
                </View>
            ) : (
                <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
                    <AppCard style={styles.heroCard}>
                        <View style={styles.heroTop}>
                            <Text style={styles.expenseTitle}>{expense.title}</Text>
                            <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                                <Text style={[styles.statusText, { color: badge.text }]}>{t(`expenses.statuses.${expense.paymentStatus}`)}</Text>
                            </View>
                        </View>

                        <Text style={styles.heroTotal}>{formatRupees(expense.totalAmount)}</Text>

                        <View style={styles.amountsStrip}>
                            <View style={styles.amountCol}>
                                <Text style={styles.amountLabel}>{t("expenses.paidLabel")}</Text>
                                <Text style={[styles.amountVal, { color: COLORS.success }]}>{formatRupees(expense.paidAmount)}</Text>
                            </View>
                            <View style={styles.amountDivider} />
                            <View style={styles.amountCol}>
                                <Text style={styles.amountLabel}>{t("expenses.pendingLabel")}</Text>
                                <Text style={[styles.amountVal, { color: pendingAmt > 0 ? COLORS.warning : COLORS.textSecondary }]}>{formatRupees(pendingAmt)}</Text>
                            </View>
                        </View>

                        {pendingAmt > 0 ? (
                            <AppButton
                                title={t("expenses.payNowBtn")}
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
                        {expense.equipment ? (
                            <View style={styles.detailRow}>
                                <Tractor size={16} color={COLORS.equipmentPrimary} />
                                <Text style={styles.detailLabel}>{t("equipment.masterEquipments")}:</Text>
                                <Text style={styles.detailValue}>{expense.equipment.name}</Text>
                            </View>
                        ) : null}

                        <View style={styles.detailRow}>
                            <Tag size={16} color={COLORS.textSecondary} />
                            <Text style={styles.detailLabel}>{t("equipment.expenseCategoryLabel").replace(" *", "")}:</Text>
                            <Text style={styles.detailValue}>{t(`equipment.expenseCategories.${expense.category}`)}</Text>
                        </View>

                        <View style={styles.detailRow}>
                            <Calendar size={16} color={COLORS.textSecondary} />
                            <Text style={styles.detailLabel}>{t("equipment.expenseDateLabel").replace(" *", "")}:</Text>
                            <Text style={styles.detailValue}>{formatDisplayDate(expense.expenseDate)}</Text>
                        </View>

                        {expense.qty !== null && expense.qty !== undefined ? (
                            <View style={styles.detailRow}>
                                <Wallet size={16} color={COLORS.textSecondary} />
                                <Text style={styles.detailLabel}>{t("expenses.qtyLabel")}:</Text>
                                <Text style={styles.detailValue}>
                                    {Number(expense.qty)} {expense.unit ? t(`expenses.units.${expense.unit}`) : ""}
                                    {expense.rate !== null && expense.rate !== undefined ? ` × ${formatRupees(expense.rate)}` : ""}
                                </Text>
                            </View>
                        ) : null}

                        {expense.contact ? (
                            <View style={styles.detailRow}>
                                <Store size={16} color={COLORS.textSecondary} />
                                <Text style={styles.detailLabel}>{t("equipment.vendorOrDriverLabel")}:</Text>
                                <Text style={styles.detailValue}>
                                    {expense.contact.name}
                                    {expense.contact.phone ? ` (${expense.contact.phone})` : ""}
                                </Text>
                            </View>
                        ) : null}

                        {expense.notes ? <Text style={styles.notesBlock}>{expense.notes}</Text> : null}
                    </AppCard>

                    {photos.length > 0 ? (
                        <AppCard style={styles.photosCard}>
                            <Text style={styles.sectionTitle}>{t("expenses.billPhotosLabel")}</Text>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photosRow}>
                                {photos.map((url, idx) => (
                                    <Pressable key={url} onPress={() => setZoomIndex(idx)}>
                                        <Image source={{ uri: resolveServerFileUrl(url) || undefined }} style={styles.photoThumb} />
                                    </Pressable>
                                ))}
                            </ScrollView>
                        </AppCard>
                    ) : null}

                    <AppCard style={styles.paymentsCard}>
                        <View style={styles.paymentsHeader}>
                            <Text style={styles.sectionTitle}>{t("expenses.paymentsCardTitle")}</Text>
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

                        {!expense.payments || expense.payments.length === 0 ? (
                            <Text style={styles.noPaymentsText}>{t("expenses.noPaymentsYet")}</Text>
                        ) : (
                            expense.payments.map((p) => (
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

            {expense ? (
                <PaymentModal
                    visible={paymentModalOpen}
                    onClose={() => {
                        setPaymentModalOpen(false);
                        setEditingPayment(null);
                    }}
                    targetType={PAYMENT_TARGET_TYPE.EQUIPMENT_EXPENSE}
                    targetId={expense.id}
                    title={expense.title}
                    maxAmount={pendingAmt}
                    farmYearId={expense.farmYearId}
                    editingPayment={editingPayment}
                    direction={PAYMENT_DIRECTION.OUT}
                    onSuccess={() => void refetch()}
                />
            ) : null}

            <PhotoZoomModal photos={photos} activeIndex={zoomIndex} onChangeIndex={setZoomIndex} />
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
    expenseTitle: {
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
        color: COLORS.danger,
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
    photosCard: {
        padding: SPACING.md,
        gap: SPACING.sm,
    },
    photosRow: {
        gap: SPACING.sm,
    },
    photoThumb: {
        width: 82,
        height: 82,
        borderRadius: RADIUS.md,
        backgroundColor: COLORS.surfaceMuted,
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
        color: COLORS.danger,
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
