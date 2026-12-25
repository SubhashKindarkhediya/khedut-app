import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, ChevronLeft, ChevronRight, Edit3, LandPlot, Plus, Store, Trash2, Wallet, X } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { AppButton, AppCard, ScreenWrapper } from "@/components/ui";
import { resolveServerFileUrl } from "@/configs/env";
import { COLORS, EXPENSE_REF_TYPE, FONT_SIZES, PAYMENT_STATUS, PAYMENT_TARGET_TYPE, RADIUS, ROUTES, SPACING, TOUCH_TARGET } from "@/constants";
import { PaymentModal } from "@/modules/farming/PaymentModal";
import { expenseService, paymentService } from "@/services";
import type { IPayment } from "@/types";
import { extractApiErrorMessage, formatDisplayDate, formatRupees } from "@/utils";

export default function ExpenseDetailScreen() {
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
        queryKey: ["expense", id],
        queryFn: () => expenseService.getById(id),
        enabled: Boolean(id),
    });

    const deleteExpenseMutation = useMutation({
        mutationFn: () => expenseService.remove(id),
        onSuccess: async () => {
            await Promise.all([queryClient.invalidateQueries({ queryKey: ["expenses"] }), queryClient.invalidateQueries({ queryKey: ["dashboard"] })]);
            router.back();
        },
        onError: (error) => {
            Alert.alert(t("common.error"), extractApiErrorMessage(error));
        },
    });

    const deletePaymentMutation = useMutation({
        mutationFn: (paymentId: string) => paymentService.remove(paymentId),
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["expenses"] }),
                queryClient.invalidateQueries({ queryKey: ["expense", id] }),
                queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
            ]);
            void refetch();
        },
        onError: (error) => {
            Alert.alert(t("common.error"), extractApiErrorMessage(error));
        },
    });

    const confirmDeleteExpense = () => {
        Alert.alert(t("actions.delete"), t("expenses.deleteConfirm", { name: expense?.itemName || "" }), [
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

    const isSystemManaged = Boolean(expense?.refType);
    const pendingAmount = Number(expense?.pendingAmount || 0);
    const billPhotos = expense?.attachmentUrls && expense.attachmentUrls.length > 0 ? expense.attachmentUrls : expense?.attachmentUrl ? [expense.attachmentUrl] : [];

    return (
        <ScreenWrapper scrollable contentContainerStyle={styles.container}>
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
                    <ArrowLeft size={22} color={COLORS.textPrimary} />
                </Pressable>
                <Text style={styles.title}>{t("expenses.detailTitle")}</Text>
                {expense && !isSystemManaged ? (
                    <View style={styles.headerActions}>
                        <Pressable
                            onPress={() =>
                                router.push({
                                    pathname: ROUTES.FARMING_EXPENSE_FORM,
                                    params: { id: expense.id },
                                })
                            }
                            style={styles.iconActionBtn}
                            hitSlop={8}
                        >
                            <Edit3 size={18} color={COLORS.primary} />
                        </Pressable>
                        <Pressable onPress={confirmDeleteExpense} style={[styles.iconActionBtn, { backgroundColor: COLORS.dangerTint }]} hitSlop={8}>
                            <Trash2 size={18} color={COLORS.danger} />
                        </Pressable>
                    </View>
                ) : null}
            </View>

            {isLoading || !expense ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={COLORS.primary} />
                </View>
            ) : (
                <>
                    {/* Main Expense Summary Card */}
                    <AppCard style={styles.card}>
                        <View style={styles.topMetaRow}>
                            <Text style={styles.categoryChip}>{t(`expenses.categories.${expense.category}`)}</Text>
                            <View
                                style={[
                                    styles.statusPill,
                                    expense.paymentStatus === PAYMENT_STATUS.PAID
                                        ? { backgroundColor: COLORS.successTint }
                                        : expense.paymentStatus === PAYMENT_STATUS.PARTIAL
                                          ? { backgroundColor: COLORS.warningTint }
                                          : { backgroundColor: COLORS.dangerTint },
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.statusText,
                                        expense.paymentStatus === PAYMENT_STATUS.PAID
                                            ? { color: COLORS.success }
                                            : expense.paymentStatus === PAYMENT_STATUS.PARTIAL
                                              ? { color: COLORS.warning }
                                              : { color: COLORS.danger },
                                    ]}
                                >
                                    {t(`expenses.statuses.${expense.paymentStatus}`)}
                                </Text>
                            </View>
                        </View>

                        <Text style={styles.itemTitle}>{expense.itemName}</Text>
                        <Text style={styles.dateText}>
                            {formatDisplayDate(expense.expenseDate)} • {t(`expenses.kinds.${expense.kind}`)}
                        </Text>

                        {expense.qty && expense.rate ? (
                            <Text style={styles.qtyRateLine}>
                                {Number(expense.qty)} {expense.unit ? t(`expenses.units.${expense.unit}`) : ""} × {formatRupees(expense.rate)}
                            </Text>
                        ) : null}

                        <View style={styles.amountsBox}>
                            <View style={styles.amountCol}>
                                <Text style={styles.amountLabel}>{t("expenses.totalLabel")}</Text>
                                <Text style={styles.amountValue}>{formatRupees(expense.totalAmount)}</Text>
                            </View>
                            <View style={styles.amountCol}>
                                <Text style={styles.amountLabel}>{t("expenses.paidLabel")}</Text>
                                <Text style={[styles.amountValue, { color: COLORS.success }]}>{formatRupees(expense.paidAmount)}</Text>
                            </View>
                            <View style={styles.amountCol}>
                                <Text style={styles.amountLabel}>{t("expenses.pendingLabel")}</Text>
                                <Text style={[styles.amountValue, { color: pendingAmount > 0 ? COLORS.danger : COLORS.textSecondary }]}>{formatRupees(pendingAmount)}</Text>
                            </View>
                        </View>

                        {expense.farm?.name || expense.contact?.name ? (
                            <View style={styles.metaFooter}>
                                {expense.farm?.name ? (
                                    <View style={styles.metaChip}>
                                        <LandPlot size={14} color={COLORS.primary} />
                                        <Text style={styles.metaChipText}>{expense.farm.name}</Text>
                                    </View>
                                ) : null}
                                {expense.contact?.name ? (
                                    <View style={styles.metaChip}>
                                        <Store size={14} color={COLORS.peach} />
                                        <Text style={styles.metaChipText}>{expense.contact.name}</Text>
                                    </View>
                                ) : null}
                            </View>
                        ) : null}

                        {expense.notes ? <Text style={styles.notesText}>{expense.notes}</Text> : null}

                        {billPhotos.length > 0 ? (
                            <View style={styles.billGallerySection}>
                                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.billGalleryRow}>
                                    {billPhotos.map((photoPath, idx) => (
                                        <Pressable key={photoPath} onPress={() => setZoomIndex(idx)} style={styles.billPhotoCard}>
                                            <Image source={{ uri: resolveServerFileUrl(photoPath) || undefined }} style={styles.billThumb} resizeMode="cover" />
                                        </Pressable>
                                    ))}
                                </ScrollView>
                                <Text style={styles.billPhotoHint}>{t("expenses.billPhotoTapHint")}</Text>
                            </View>
                        ) : null}

                        {isSystemManaged ? (
                            <View style={styles.systemNoteBox}>
                                <Text style={styles.systemNoteText}>
                                    {expense.refType === EXPENSE_REF_TYPE.LABOUR ? t("expenses.systemBadgeLabour") : t("expenses.systemBadgeLease")} — {t("expenses.systemManagedNote")}
                                </Text>
                            </View>
                        ) : null}

                        {pendingAmount > 0 ? (
                            <AppButton
                                title={t("expenses.addPaymentBtn")}
                                onPress={() => {
                                    setEditingPayment(null);
                                    setPaymentModalOpen(true);
                                }}
                                style={styles.payCta}
                            />
                        ) : null}
                    </AppCard>

                    {/* Crop Allocations Breakdown */}
                    {expense.allocations && expense.allocations.length > 0 ? (
                        <AppCard style={styles.card}>
                            <Text style={styles.sectionTitle}>{t("expenses.allocationsCardTitle")}</Text>
                            {expense.allocations.map((alloc) => (
                                <View key={alloc.id} style={styles.allocRow}>
                                    <View style={styles.allocLeft}>
                                        <Text style={styles.allocCropName}>{alloc.crop?.cropName || "-"}</Text>
                                        <Text style={styles.allocSub}>{Number(alloc.allocatedPct)}%</Text>
                                    </View>
                                    <Text style={styles.allocAmount}>{formatRupees(alloc.allocatedAmount)}</Text>
                                </View>
                            ))}
                        </AppCard>
                    ) : null}

                    {/* Payment History */}
                    <AppCard style={styles.card}>
                        <View style={styles.paymentsHeader}>
                            <Text style={styles.sectionTitleNoMargin}>{t("expenses.paymentsCardTitle")}</Text>
                            {pendingAmount > 0 ? (
                                <Pressable
                                    onPress={() => {
                                        setEditingPayment(null);
                                        setPaymentModalOpen(true);
                                    }}
                                    style={styles.smallAddPayBtn}
                                >
                                    <Plus size={14} color={COLORS.primary} />
                                    <Text style={styles.smallAddPayText}>{t("expenses.payNowBtn")}</Text>
                                </Pressable>
                            ) : null}
                        </View>

                        {!expense.payments || expense.payments.length === 0 ? (
                            <Text style={styles.emptyPayText}>{t("expenses.noPaymentsYet")}</Text>
                        ) : (
                            expense.payments.map((payment) => (
                                <View key={payment.id} style={styles.paymentRow}>
                                    <View style={styles.paymentIconCircle}>
                                        <Wallet size={16} color={COLORS.success} />
                                    </View>
                                    <View style={styles.paymentTextCol}>
                                        <Text style={styles.paymentAmount}>{formatRupees(payment.amount)}</Text>
                                        <Text style={styles.paymentMeta}>
                                            {formatDisplayDate(payment.paymentDate)} • {t(`expenses.paymentModes.${payment.paymentMode}`)}
                                            {payment.partnerContact?.name ? ` • ${payment.partnerContact.name}` : ""}
                                        </Text>
                                        {payment.referenceNo ? <Text style={styles.paymentRef}>Ref: {payment.referenceNo}</Text> : null}
                                    </View>
                                    <View style={styles.paymentActions}>
                                        <Pressable
                                            onPress={() => {
                                                setEditingPayment(payment);
                                                setPaymentModalOpen(true);
                                            }}
                                            hitSlop={8}
                                            style={styles.payActionIcon}
                                        >
                                            <Edit3 size={15} color={COLORS.primary} />
                                        </Pressable>
                                        <Pressable onPress={() => confirmDeletePayment(payment)} hitSlop={8} style={styles.payActionIcon}>
                                            <Trash2 size={15} color={COLORS.danger} />
                                        </Pressable>
                                    </View>
                                </View>
                            ))
                        )}
                    </AppCard>
                </>
            )}

            {expense ? (
                <PaymentModal
                    visible={paymentModalOpen}
                    onClose={() => {
                        setPaymentModalOpen(false);
                        setEditingPayment(null);
                    }}
                    targetType={PAYMENT_TARGET_TYPE.EXPENSE}
                    targetId={expense.id}
                    title={expense.itemName}
                    maxAmount={pendingAmount}
                    farmYearId={expense.farmYearId}
                    farmId={expense.farmId}
                    editingPayment={editingPayment}
                    onSuccess={() => void refetch()}
                />
            ) : null}

            {billPhotos.length > 0 && zoomIndex !== null ? (
                <Modal visible transparent animationType="fade" onRequestClose={() => setZoomIndex(null)}>
                    <View style={styles.zoomBackdrop}>
                        <Pressable onPress={() => setZoomIndex(null)} style={styles.zoomCloseBtn} hitSlop={10}>
                            <X size={24} color={COLORS.textOnPrimary} />
                        </Pressable>

                        <Image source={{ uri: resolveServerFileUrl(billPhotos[zoomIndex]) || undefined }} style={styles.zoomImage} resizeMode="contain" />

                        {billPhotos.length > 1 ? (
                            <View style={styles.zoomNavRow}>
                                <Pressable onPress={() => setZoomIndex((idx) => (idx !== null && idx > 0 ? idx - 1 : billPhotos.length - 1))} style={styles.zoomNavBtn} hitSlop={10}>
                                    <ChevronLeft size={22} color={COLORS.textOnPrimary} />
                                </Pressable>
                                <Text style={styles.zoomCounterText}>
                                    {zoomIndex + 1} / {billPhotos.length}
                                </Text>
                                <Pressable onPress={() => setZoomIndex((idx) => (idx !== null ? (idx + 1) % billPhotos.length : 0))} style={styles.zoomNavBtn} hitSlop={10}>
                                    <ChevronRight size={22} color={COLORS.textOnPrimary} />
                                </Pressable>
                            </View>
                        ) : null}
                    </View>
                </Modal>
            ) : null}
        </ScreenWrapper>
    );
}

const styles = StyleSheet.create({
    container: {
        paddingBottom: SPACING.xxl,
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
        marginBottom: SPACING.md,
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
    title: {
        flex: 1,
        fontSize: FONT_SIZES.xl,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    headerActions: {
        flexDirection: "row",
        gap: SPACING.xs,
    },
    iconActionBtn: {
        width: TOUCH_TARGET.smallHeight,
        height: TOUCH_TARGET.smallHeight,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.primaryTint,
        alignItems: "center",
        justifyContent: "center",
    },
    center: {
        paddingVertical: SPACING.xxl,
        alignItems: "center",
    },
    card: {
        marginBottom: SPACING.md,
    },
    topMetaRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: SPACING.xs,
    },
    categoryChip: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "800",
        color: COLORS.primary,
        backgroundColor: COLORS.primaryTint,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: RADIUS.pill,
    },
    statusPill: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: RADIUS.pill,
    },
    statusText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "800",
    },
    itemTitle: {
        fontSize: FONT_SIZES.xl,
        fontWeight: "800",
        color: COLORS.textPrimary,
        marginTop: 4,
    },
    dateText: {
        fontSize: FONT_SIZES.xs + 1,
        color: COLORS.textSecondary,
        marginTop: 2,
    },
    qtyRateLine: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textPrimary,
        marginTop: SPACING.xs,
    },
    amountsBox: {
        flexDirection: "row",
        backgroundColor: COLORS.background,
        borderRadius: RADIUS.md,
        padding: SPACING.sm + 2,
        marginTop: SPACING.md,
    },
    amountCol: {
        flex: 1,
        alignItems: "center",
    },
    amountLabel: {
        fontSize: 11,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    amountValue: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
        color: COLORS.textPrimary,
        marginTop: 2,
    },
    metaFooter: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: SPACING.xs,
        marginTop: SPACING.md,
    },
    metaChip: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        backgroundColor: COLORS.surfaceMuted,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: RADIUS.sm,
    },
    metaChipText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    notesText: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.textSecondary,
        marginTop: SPACING.sm,
        lineHeight: 20,
    },
    billGallerySection: {
        marginTop: SPACING.md,
    },
    billGalleryRow: {
        flexDirection: "row",
        gap: SPACING.sm,
    },
    billPhotoCard: {
        width: 120,
        height: 120,
        borderRadius: RADIUS.md,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: COLORS.border,
        backgroundColor: COLORS.background,
    },
    billThumb: {
        width: "100%",
        height: "100%",
    },
    billPhotoHint: {
        fontSize: 11,
        fontWeight: "600",
        color: COLORS.primary,
        marginTop: 6,
    },
    zoomBackdrop: {
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.92)",
        alignItems: "center",
        justifyContent: "center",
        padding: SPACING.md,
    },
    zoomCloseBtn: {
        position: "absolute",
        top: 48,
        right: 20,
        zIndex: 10,
        width: 40,
        height: 40,
        borderRadius: RADIUS.pill,
        backgroundColor: "rgba(255,255,255,0.2)",
        alignItems: "center",
        justifyContent: "center",
    },
    zoomImage: {
        width: "100%",
        height: "75%",
    },
    zoomNavRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.lg,
        marginTop: SPACING.md,
    },
    zoomNavBtn: {
        width: 40,
        height: 40,
        borderRadius: RADIUS.pill,
        backgroundColor: "rgba(255,255,255,0.2)",
        alignItems: "center",
        justifyContent: "center",
    },
    zoomCounterText: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.textOnPrimary,
    },
    systemNoteBox: {
        backgroundColor: COLORS.infoBlueTint,
        borderRadius: RADIUS.md,
        padding: SPACING.sm + 2,
        marginTop: SPACING.md,
    },
    systemNoteText: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.infoBlue,
        fontWeight: "600",
        lineHeight: 18,
    },
    payCta: {
        marginTop: SPACING.md,
    },
    sectionTitle: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
        color: COLORS.textPrimary,
        marginBottom: SPACING.sm,
    },
    sectionTitleNoMargin: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    allocRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingVertical: SPACING.xs + 2,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.surfaceMuted,
    },
    allocLeft: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.xs,
    },
    allocCropName: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    allocSub: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        fontWeight: "600",
    },
    allocAmount: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    paymentsHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: SPACING.sm,
    },
    smallAddPayBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: COLORS.primaryTint,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: RADIUS.pill,
    },
    smallAddPayText: {
        fontSize: 12,
        fontWeight: "800",
        color: COLORS.primary,
    },
    emptyPayText: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.textSecondary,
        paddingVertical: SPACING.xs,
    },
    paymentRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
        paddingVertical: SPACING.sm,
        borderTopWidth: 1,
        borderTopColor: COLORS.surfaceMuted,
    },
    paymentIconCircle: {
        width: 34,
        height: 34,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.successTint,
        alignItems: "center",
        justifyContent: "center",
    },
    paymentTextCol: {
        flex: 1,
    },
    paymentAmount: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    paymentMeta: {
        fontSize: 12,
        color: COLORS.textSecondary,
        marginTop: 1,
    },
    paymentRef: {
        fontSize: 11,
        color: COLORS.textMuted,
        marginTop: 1,
    },
    paymentActions: {
        flexDirection: "row",
        gap: 4,
    },
    payActionIcon: {
        padding: 6,
    },
});
