import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, Edit3, Info, LandPlot, Plus, Trash2, UserCheck, Wallet } from "lucide-react-native";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { AppButton, AppCard, ScreenWrapper } from "@/components/ui";
import { COLORS, FONT_SIZES, PAYMENT_DIRECTION, PAYMENT_STATUS, PAYMENT_TARGET_TYPE, RADIUS, ROUTES, SPACING, TOUCH_TARGET, WAGE_TYPE } from "@/constants";
import { PaymentModal } from "@/modules/farming/PaymentModal";
import { labourService, paymentService } from "@/services";
import { showErrorToast } from "@/store";
import type { IPayment } from "@/types";
import { extractApiErrorMessage, formatDisplayDate, formatRupees } from "@/utils";

export default function LabourDetailScreen() {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const { id } = useLocalSearchParams<{ id: string }>();

    const [paymentModalOpen, setPaymentModalOpen] = useState(false);
    const [editingPayment, setEditingPayment] = useState<IPayment | null>(null);

    const {
        data: labour,
        isLoading,
        refetch,
    } = useQuery({
        queryKey: ["labour", id],
        queryFn: () => labourService.getById(id),
        enabled: Boolean(id),
    });

    const deleteLabourMutation = useMutation({
        mutationFn: () => labourService.remove(id),
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["labours"] }),
                queryClient.invalidateQueries({ queryKey: ["expenses"] }),
                queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
            ]);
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
                queryClient.invalidateQueries({ queryKey: ["labours"] }),
                queryClient.invalidateQueries({ queryKey: ["labour", id] }),
                queryClient.invalidateQueries({ queryKey: ["expenses"] }),
                queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
            ]);
            void refetch();
        },
        onError: (error) => {
            showErrorToast(extractApiErrorMessage(error));
        },
    });

    const mergedPayments = useMemo(() => {
        const byId = new Map<string, IPayment>();
        for (const p of labour?.payments || []) {
            byId.set(p.id, p);
        }
        for (const p of labour?.expense?.payments || []) {
            byId.set(p.id, p);
        }
        return Array.from(byId.values()).sort((a, b) => String(b.paymentDate).localeCompare(String(a.paymentDate)));
    }, [labour]);

    const confirmDeleteLabour = () => {
        Alert.alert(t("actions.delete"), t("labours.deleteConfirm", { name: labour?.workTitle || "" }), [
            { text: t("common.no"), style: "cancel" },
            { text: t("common.yes"), style: "destructive", onPress: () => deleteLabourMutation.mutate() },
        ]);
    };

    const confirmDeletePayment = (payment: IPayment) => {
        Alert.alert(t("actions.delete"), t("expenses.deletePaymentConfirm", { amount: formatRupees(payment.amount) }), [
            { text: t("common.no"), style: "cancel" },
            { text: t("common.yes"), style: "destructive", onPress: () => deletePaymentMutation.mutate(payment.id) },
        ]);
    };

    const pendingAmount = Number(labour?.pendingAmount || 0);
    const allocations = labour?.expense?.allocations || [];

    return (
        <ScreenWrapper scrollable contentContainerStyle={styles.container}>
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
                    <ArrowLeft size={22} color={COLORS.textPrimary} />
                </Pressable>
                <Text style={styles.title}>{t("labours.detailTitle")}</Text>
                {labour ? (
                    <View style={styles.headerActions}>
                        <Pressable
                            onPress={() =>
                                router.push({
                                    pathname: ROUTES.FARMING_LABOUR_FORM,
                                    params: { id: labour.id },
                                })
                            }
                            style={styles.iconActionBtn}
                            hitSlop={8}
                        >
                            <Edit3 size={18} color={COLORS.primary} />
                        </Pressable>
                        <Pressable onPress={confirmDeleteLabour} style={[styles.iconActionBtn, { backgroundColor: COLORS.dangerTint }]} hitSlop={8}>
                            <Trash2 size={18} color={COLORS.danger} />
                        </Pressable>
                    </View>
                ) : null}
            </View>

            {isLoading || !labour ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={COLORS.primary} />
                </View>
            ) : (
                <>
                    <AppCard style={styles.card}>
                        <View style={styles.topMetaRow}>
                            <Text style={styles.wageBadge}>{t(`labours.wageTypes.${labour.wageType}`)}</Text>
                            <View
                                style={[
                                    styles.statusPill,
                                    labour.paymentStatus === PAYMENT_STATUS.PAID
                                        ? { backgroundColor: COLORS.successTint }
                                        : labour.paymentStatus === PAYMENT_STATUS.PARTIAL
                                          ? { backgroundColor: COLORS.warningTint }
                                          : { backgroundColor: COLORS.dangerTint },
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.statusText,
                                        labour.paymentStatus === PAYMENT_STATUS.PAID
                                            ? { color: COLORS.success }
                                            : labour.paymentStatus === PAYMENT_STATUS.PARTIAL
                                              ? { color: COLORS.warning }
                                              : { color: COLORS.danger },
                                    ]}
                                >
                                    {t(`expenses.statuses.${labour.paymentStatus}`)}
                                </Text>
                            </View>
                        </View>

                        <Text style={styles.workTitle}>{labour.workTitle}</Text>
                        <Text style={styles.dateText}>{formatDisplayDate(labour.workDate)}</Text>

                        {labour.wageType !== WAGE_TYPE.CONTRACT || labour.workerCount > 1 || (labour.halfDayWorkerCount ?? 0) > 0 || labour.rate ? (
                            <Text style={styles.formulaLine}>
                                {labour.workerCount > 0 ? t("labours.workersShort", { count: labour.workerCount }) : ""}
                                {labour.workerCount > 0 && labour.days && Number(labour.days) > 0 ? ` × ${t("labours.daysShort", { days: Number(labour.days) })}` : ""}
                                {labour.halfDayWorkerCount && labour.halfDayWorkerCount > 0
                                    ? `${labour.workerCount > 0 ? " + " : ""}${t("labours.halfWorkersShort", { count: labour.halfDayWorkerCount })}${labour.halfDayCount && Number(labour.halfDayCount) > 0 ? ` × ${Number(labour.halfDayCount)}` : ""}`
                                    : ""}
                                {labour.rate && Number(labour.rate) > 0 ? ` × ${formatRupees(labour.rate)}` : ""}
                            </Text>
                        ) : null}

                        <View style={styles.amountsBox}>
                            <View style={styles.amountCol}>
                                <Text style={styles.amountLabel}>{t("labours.totalLabel")}</Text>
                                <Text style={styles.amountValue}>{formatRupees(labour.totalAmount)}</Text>
                            </View>
                            <View style={styles.amountDivider} />
                            <View style={styles.amountCol}>
                                <Text style={styles.amountLabel}>{t("labours.paidLabel")}</Text>
                                <Text style={[styles.amountValue, { color: COLORS.success }]}>{formatRupees(labour.paidAmount)}</Text>
                            </View>
                            <View style={styles.amountDivider} />
                            <View style={styles.amountCol}>
                                <Text style={styles.amountLabel}>{t("labours.pendingLabel")}</Text>
                                <Text style={[styles.amountValue, { color: pendingAmount > 0 ? COLORS.danger : COLORS.textSecondary }]}>{formatRupees(pendingAmount)}</Text>
                            </View>
                        </View>

                        {labour.farm?.name || labour.contact?.name ? (
                            <View style={styles.metaFooter}>
                                {labour.farm?.name ? (
                                    <View style={styles.metaChip}>
                                        <LandPlot size={14} color={COLORS.primary} />
                                        <Text style={styles.metaChipText}>{labour.farm.name}</Text>
                                    </View>
                                ) : null}
                                {labour.contact?.name ? (
                                    <View style={styles.metaChip}>
                                        <UserCheck size={14} color={COLORS.peach} />
                                        <Text style={styles.metaChipText}>{labour.contact.name}</Text>
                                    </View>
                                ) : null}
                            </View>
                        ) : null}

                        {labour.notes ? <Text style={styles.notesText}>{labour.notes}</Text> : null}

                        <View style={styles.syncInfoBox}>
                            <Info size={14} color={COLORS.infoBlue} />
                            <Text style={styles.syncInfoText}>{t("labours.autoExpenseNote")}</Text>
                        </View>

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

                    {allocations.length > 0 ? (
                        <AppCard style={styles.card}>
                            <Text style={styles.sectionTitle}>{t("expenses.allocationsCardTitle")}</Text>
                            {allocations.map((alloc) => (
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

                        {mergedPayments.length === 0 ? (
                            <Text style={styles.emptyPayText}>{t("expenses.noPaymentsYet")}</Text>
                        ) : (
                            mergedPayments.map((payment) => (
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

            {labour ? (
                <PaymentModal
                    visible={paymentModalOpen}
                    onClose={() => {
                        setPaymentModalOpen(false);
                        setEditingPayment(null);
                    }}
                    targetType={PAYMENT_TARGET_TYPE.LABOUR_ENTRY}
                    direction={PAYMENT_DIRECTION.OUT}
                    targetId={labour.id}
                    title={labour.workTitle}
                    maxAmount={pendingAmount}
                    farmYearId={labour.farmYearId}
                    farmId={labour.farmId}
                    editingPayment={editingPayment}
                    onSuccess={() => void refetch()}
                />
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
        paddingTop: SPACING.sm,
        paddingBottom: SPACING.sm + 2,
        marginBottom: SPACING.md,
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
        width: 38,
        height: 38,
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
        marginBottom: SPACING.sm + 2,
    },
    topMetaRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: SPACING.sm,
    },
    wageBadge: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "800",
        color: COLORS.infoBlue,
        backgroundColor: COLORS.infoBlueTint,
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
    workTitle: {
        fontSize: FONT_SIZES.xl,
        fontWeight: "900",
        color: COLORS.textPrimary,
    },
    dateText: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.textSecondary,
        fontWeight: "600",
        marginTop: 2,
    },
    formulaLine: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.primary,
        marginTop: SPACING.sm,
    },
    amountsBox: {
        flexDirection: "row",
        backgroundColor: COLORS.background,
        borderRadius: RADIUS.md,
        borderWidth: 1,
        borderColor: COLORS.surfaceMuted,
        paddingVertical: SPACING.sm + 2,
        paddingHorizontal: SPACING.xs,
        marginTop: SPACING.md,
    },
    amountDivider: {
        width: 1,
        backgroundColor: COLORS.border,
    },
    amountCol: {
        flex: 1,
        alignItems: "center",
    },
    amountLabel: {
        fontSize: 11,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    amountValue: {
        fontSize: FONT_SIZES.md,
        fontWeight: "900",
        color: COLORS.textPrimary,
        marginTop: 3,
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
        borderRadius: RADIUS.pill,
    },
    metaChipText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    notesText: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.textSecondary,
        marginTop: SPACING.md,
        lineHeight: 20,
    },
    syncInfoBox: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.xs + 2,
        backgroundColor: COLORS.infoBlueTint,
        borderRadius: RADIUS.md,
        padding: SPACING.sm + 2,
        marginTop: SPACING.md,
    },
    syncInfoText: {
        flex: 1,
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.infoBlue,
        lineHeight: 17,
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
        paddingVertical: SPACING.sm,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.surfaceMuted,
    },
    allocLeft: {
        flex: 1,
    },
    allocCropName: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    allocSub: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
    },
    allocAmount: {
        fontSize: FONT_SIZES.md,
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
        color: COLORS.textMuted,
        fontStyle: "italic",
    },
    paymentRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
        paddingVertical: SPACING.sm,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.surfaceMuted,
    },
    paymentIconCircle: {
        width: 34,
        height: 34,
        borderRadius: 17,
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
        fontSize: FONT_SIZES.xs,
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
        gap: 6,
    },
    payActionIcon: {
        padding: 6,
    },
});
