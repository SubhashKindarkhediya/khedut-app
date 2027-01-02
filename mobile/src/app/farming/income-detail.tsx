import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, Edit3, LandPlot, Plus, Trash2, UserCheck, Wallet } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { AppButton, AppCard, ScreenWrapper } from "@/components/ui";
import { resolveServerFileUrl } from "@/configs/env";
import { COLORS, FONT_SIZES, PAYMENT_DIRECTION, PAYMENT_STATUS, PAYMENT_TARGET_TYPE, RADIUS, ROUTES, SPACING, TOUCH_TARGET } from "@/constants";
import { PaymentModal } from "@/modules/farming/PaymentModal";
import { PhotoZoomModal } from "@/modules/farming/PhotoZoomModal";
import { contactService, incomeService, paymentService } from "@/services";
import { showErrorToast } from "@/store";
import type { IPayment } from "@/types";
import { extractApiErrorMessage, formatDisplayDate, formatRupees } from "@/utils";

export default function IncomeDetailScreen() {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const { id } = useLocalSearchParams<{ id: string }>();

    const [paymentModalOpen, setPaymentModalOpen] = useState(false);
    const [editingPayment, setEditingPayment] = useState<IPayment | null>(null);
    const [zoomIndex, setZoomIndex] = useState<number | null>(null);

    const {
        data: income,
        isLoading,
        refetch,
    } = useQuery({
        queryKey: ["income", id],
        queryFn: () => incomeService.getById(id),
        enabled: Boolean(id),
    });

    const { data: contacts = [] } = useQuery({
        queryKey: ["contacts"],
        queryFn: () => contactService.getAll(),
        enabled: Boolean(income?.partnerShareOverrides?.length),
    });

    const deleteIncomeMutation = useMutation({
        mutationFn: () => incomeService.remove(id),
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["incomes"] }),
                queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
                queryClient.invalidateQueries({ queryKey: ["settlementCalculate"] }),
                queryClient.invalidateQueries({ queryKey: ["pendingDues"] }),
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
                queryClient.invalidateQueries({ queryKey: ["incomes"] }),
                queryClient.invalidateQueries({ queryKey: ["income", id] }),
                queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
                queryClient.invalidateQueries({ queryKey: ["settlementCalculate"] }),
                queryClient.invalidateQueries({ queryKey: ["pendingDues"] }),
            ]);
            void refetch();
        },
        onError: (error) => {
            showErrorToast(extractApiErrorMessage(error));
        },
    });

    const confirmDeleteIncome = () => {
        Alert.alert(t("actions.delete"), t("incomes.deleteConfirm", { name: income?.title || "" }), [
            { text: t("common.no"), style: "cancel" },
            { text: t("common.yes"), style: "destructive", onPress: () => deleteIncomeMutation.mutate() },
        ]);
    };

    const confirmDeletePayment = (payment: IPayment) => {
        Alert.alert(t("actions.delete"), t("incomes.deletePaymentConfirm", { amount: formatRupees(payment.amount) }), [
            { text: t("common.no"), style: "cancel" },
            { text: t("common.yes"), style: "destructive", onPress: () => deletePaymentMutation.mutate(payment.id) },
        ]);
    };

    const pendingAmount = Number(income?.pendingAmount || 0);
    const receiptPhotos = income?.attachmentUrls && income.attachmentUrls.length > 0 ? income.attachmentUrls : income?.attachmentUrl ? [income.attachmentUrl] : [];

    const shareOverrideLabel = (() => {
        const overrides = income?.partnerShareOverrides;
        if (!overrides || overrides.length === 0) {
            return null;
        }
        if (overrides.length === 1) {
            const target = contacts.find((c) => c.id === overrides[0].contactId);
            if (target?.isSelf) {
                return t("incomes.partnerShareModes.OWNER_ONLY");
            }
            if (target?.name) {
                return `${target.name} (100%)`;
            }
            return t("incomes.partnerShareModes.PARTNER_ONLY");
        }
        return overrides
            .map((o) => {
                const c = contacts.find((item) => item.id === o.contactId);
                return `${c?.name || ""} ${Number(o.sharePct)}%`.trim();
            })
            .join(" • ");
    })();

    return (
        <ScreenWrapper scrollable contentContainerStyle={styles.container}>
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
                    <ArrowLeft size={22} color={COLORS.textPrimary} />
                </Pressable>
                <Text style={styles.title}>{t("incomes.detailTitle")}</Text>
                {income ? (
                    <View style={styles.headerActions}>
                        <Pressable
                            onPress={() =>
                                router.push({
                                    pathname: ROUTES.FARMING_INCOME_FORM,
                                    params: { id: income.id },
                                })
                            }
                            style={styles.iconActionBtn}
                            hitSlop={8}
                        >
                            <Edit3 size={18} color={COLORS.primary} />
                        </Pressable>
                        <Pressable onPress={confirmDeleteIncome} style={[styles.iconActionBtn, { backgroundColor: COLORS.dangerTint }]} hitSlop={8}>
                            <Trash2 size={18} color={COLORS.danger} />
                        </Pressable>
                    </View>
                ) : null}
            </View>

            {isLoading || !income ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={COLORS.primary} />
                </View>
            ) : (
                <>
                    <AppCard style={styles.card}>
                        <View style={styles.topMetaRow}>
                            <Text style={styles.categoryChip}>{t(`incomes.categories.${income.category}`)}</Text>
                            <View
                                style={[
                                    styles.statusPill,
                                    income.paymentStatus === PAYMENT_STATUS.PAID
                                        ? { backgroundColor: COLORS.successTint }
                                        : income.paymentStatus === PAYMENT_STATUS.PARTIAL
                                          ? { backgroundColor: COLORS.warningTint }
                                          : { backgroundColor: COLORS.dangerTint },
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.statusText,
                                        income.paymentStatus === PAYMENT_STATUS.PAID
                                            ? { color: COLORS.success }
                                            : income.paymentStatus === PAYMENT_STATUS.PARTIAL
                                              ? { color: COLORS.warning }
                                              : { color: COLORS.danger },
                                    ]}
                                >
                                    {t(`incomes.statuses.${income.paymentStatus}`)}
                                </Text>
                            </View>
                        </View>

                        <Text style={styles.itemTitle}>{income.title}</Text>
                        <Text style={styles.dateText}>
                            {formatDisplayDate(income.incomeDate)} • {t(`incomes.kinds.${income.kind}`)}
                        </Text>

                        {income.qty && income.rate ? (
                            <Text style={styles.qtyRateLine}>
                                {Number(income.qty)} {income.unit ? t(`expenses.units.${income.unit}`) : ""} × {formatRupees(income.rate)}
                            </Text>
                        ) : null}

                        <View style={styles.amountsBox}>
                            <View style={styles.amountCol}>
                                <Text style={styles.amountLabel}>{t("incomes.totalLabel")}</Text>
                                <Text style={[styles.amountValue, { color: COLORS.success }]}>{formatRupees(income.totalAmount)}</Text>
                            </View>
                            <View style={styles.amountDivider} />
                            <View style={styles.amountCol}>
                                <Text style={styles.amountLabel}>{t("incomes.receivedLabel")}</Text>
                                <Text style={[styles.amountValue, { color: COLORS.primary }]}>{formatRupees(income.receivedAmount)}</Text>
                            </View>
                            <View style={styles.amountDivider} />
                            <View style={styles.amountCol}>
                                <Text style={styles.amountLabel}>{t("incomes.pendingLabel")}</Text>
                                <Text style={[styles.amountValue, { color: pendingAmount > 0 ? COLORS.warning : COLORS.textSecondary }]}>{formatRupees(pendingAmount)}</Text>
                            </View>
                        </View>

                        {income.farm?.name || income.contact?.name ? (
                            <View style={styles.metaFooter}>
                                {income.farm?.name ? (
                                    <View style={styles.metaChip}>
                                        <LandPlot size={14} color={COLORS.primary} />
                                        <Text style={styles.metaChipText}>{income.farm.name}</Text>
                                    </View>
                                ) : null}
                                {income.contact?.name ? (
                                    <View style={styles.metaChip}>
                                        <UserCheck size={14} color={COLORS.infoBlue} />
                                        <Text style={styles.metaChipText}>{income.contact.name}</Text>
                                    </View>
                                ) : null}
                            </View>
                        ) : null}

                        {shareOverrideLabel ? (
                            <View style={styles.shareOverrideBadge}>
                                <Text style={styles.shareOverrideText}>{t("incomes.partnerShareOverrideBadge", { label: shareOverrideLabel })}</Text>
                            </View>
                        ) : null}

                        {income.notes ? <Text style={styles.notesText}>{income.notes}</Text> : null}

                        {receiptPhotos.length > 0 ? (
                            <View style={styles.billGallerySection}>
                                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.billGalleryRow}>
                                    {receiptPhotos.map((photoPath, idx) => (
                                        <Pressable key={photoPath} onPress={() => setZoomIndex(idx)} style={styles.billPhotoCard}>
                                            <Image source={{ uri: resolveServerFileUrl(photoPath) || undefined }} style={styles.billThumb} resizeMode="cover" />
                                        </Pressable>
                                    ))}
                                </ScrollView>
                                <Text style={styles.billPhotoHint}>{t("expenses.billPhotoTapHint")}</Text>
                            </View>
                        ) : null}

                        {pendingAmount > 0 ? (
                            <AppButton
                                title={t("incomes.addPaymentBtn")}
                                onPress={() => {
                                    setEditingPayment(null);
                                    setPaymentModalOpen(true);
                                }}
                                style={styles.payCta}
                            />
                        ) : null}
                    </AppCard>

                    {income.allocations && income.allocations.length > 0 ? (
                        <AppCard style={styles.card}>
                            <Text style={styles.sectionTitle}>{t("incomes.allocationsCardTitle")}</Text>
                            {income.allocations.map((alloc) => (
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
                            <Text style={styles.sectionTitleNoMargin}>{t("incomes.paymentsCardTitle")}</Text>
                            {pendingAmount > 0 ? (
                                <Pressable
                                    onPress={() => {
                                        setEditingPayment(null);
                                        setPaymentModalOpen(true);
                                    }}
                                    style={styles.smallAddPayBtn}
                                >
                                    <Plus size={14} color={COLORS.primary} />
                                    <Text style={styles.smallAddPayText}>{t("incomes.receiveNowBtn")}</Text>
                                </Pressable>
                            ) : null}
                        </View>

                        {!income.payments || income.payments.length === 0 ? (
                            <Text style={styles.emptyPayText}>{t("incomes.noPaymentsYet")}</Text>
                        ) : (
                            income.payments.map((payment) => (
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

            {income ? (
                <PaymentModal
                    visible={paymentModalOpen}
                    onClose={() => {
                        setPaymentModalOpen(false);
                        setEditingPayment(null);
                    }}
                    targetType={PAYMENT_TARGET_TYPE.INCOME}
                    direction={PAYMENT_DIRECTION.IN}
                    targetId={income.id}
                    title={income.title}
                    maxAmount={pendingAmount}
                    farmYearId={income.farmYearId}
                    farmId={income.farmId}
                    editingPayment={editingPayment}
                    onSuccess={() => void refetch()}
                />
            ) : null}

            <PhotoZoomModal photos={receiptPhotos} activeIndex={zoomIndex} onChangeIndex={setZoomIndex} />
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
        fontWeight: "900",
        color: COLORS.textPrimary,
    },
    dateText: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.textSecondary,
        fontWeight: "600",
        marginTop: 2,
    },
    qtyRateLine: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.primary,
        marginTop: SPACING.sm,
    },
    shareOverrideBadge: {
        marginTop: SPACING.sm,
        alignSelf: "flex-start",
        backgroundColor: COLORS.accentTint,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 5,
        borderRadius: RADIUS.sm,
    },
    shareOverrideText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.accent,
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
    billGallerySection: {
        marginTop: SPACING.md,
    },
    billGalleryRow: {
        flexDirection: "row",
        gap: SPACING.sm,
    },
    billPhotoCard: {
        width: 110,
        height: 110,
        borderRadius: RADIUS.md,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: COLORS.border,
        backgroundColor: COLORS.surfaceMuted,
    },
    billThumb: {
        width: "100%",
        height: "100%",
    },
    billPhotoHint: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.textMuted,
        marginTop: 6,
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
        color: COLORS.success,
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
