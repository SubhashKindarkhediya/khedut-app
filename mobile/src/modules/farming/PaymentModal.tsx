import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { AppButton, AppDatePicker, AppInput, AppSelect, BottomSheetModal } from "@/components/ui";
import { COLORS, FONT_SIZES, META_MEMBER_TYPE, PAYMENT_DIRECTION, PAYMENT_MODE, type PAYMENT_TARGET_TYPE, RADIUS, SPACING } from "@/constants";
import { contactService, paymentService, userFarmMetaService } from "@/services";
import { showErrorToast } from "@/store";
import type { IPayment } from "@/types";
import { extractApiErrorMessage, formatRupees, getTodayIsoDate, sanitizeDecimalInput } from "@/utils";
import { toRupeePaise } from "@/validations";

interface IPaymentModalProps {
    visible: boolean;
    onClose: () => void;
    targetType: PAYMENT_TARGET_TYPE;
    targetId: string;
    title: string;
    maxAmount: number;
    farmYearId?: string | null;
    farmId?: string | null;
    editingPayment?: IPayment | null;
    direction?: PAYMENT_DIRECTION;
    unbounded?: boolean;
    onSuccess?: () => void;
}

const PAYMENT_MODES_LIST = [PAYMENT_MODE.CASH, PAYMENT_MODE.UPI, PAYMENT_MODE.BANK, PAYMENT_MODE.CHEQUE] as const;

export const PaymentModal = ({
    visible,
    onClose,
    targetType,
    targetId,
    title,
    maxAmount,
    farmYearId,
    farmId,
    editingPayment,
    direction = PAYMENT_DIRECTION.OUT,
    unbounded = false,
    onSuccess,
}: IPaymentModalProps) => {
    const { t } = useTranslation();
    const queryClient = useQueryClient();

    const [amount, setAmount] = useState("");
    const [paymentDate, setPaymentDate] = useState(getTodayIsoDate());
    const [paymentMode, setPaymentMode] = useState<PAYMENT_MODE>(PAYMENT_MODE.CASH);
    const [partnerContactId, setPartnerContactId] = useState<string>("");
    const [referenceNo, setReferenceNo] = useState("");
    const [notes, setNotes] = useState("");

    const { data: contacts = [] } = useQuery({
        queryKey: ["contacts"],
        queryFn: () => contactService.getAll(),
        enabled: visible,
    });

    const { data: farmMetas = [] } = useQuery({
        queryKey: ["userFarmMetas", farmId, farmYearId],
        queryFn: () => userFarmMetaService.getAll({ farmId: farmId as string, farmYearId: farmYearId as string }),
        enabled: visible && Boolean(farmId) && Boolean(farmYearId),
    });

    const isIncome = direction === PAYMENT_DIRECTION.IN;
    const isEquipmentTarget = targetType.startsWith("EQUIPMENT_");
    const themeColor = isEquipmentTarget ? COLORS.equipmentPrimary : COLORS.primary;
    const themeTint = isEquipmentTarget ? COLORS.equipmentPrimaryTint : COLORS.primaryTint;

    const partnerPickerOptions = useMemo(() => {
        const partnerIds = new Set(
            farmMetas
                .filter((m) => m.memberType === META_MEMBER_TYPE.PARTNER || m.memberType === META_MEMBER_TYPE.MANAGER)
                .map((m) => m.contactId)
                .filter(Boolean),
        );
        const selfContact = contacts.find((c) => c.isSelf);
        const selfLabel = isIncome ? t("incomes.receivedBySelf") : t("expenses.paidBySelf");
        const base = [{ label: selfContact ? `${selfLabel} (${selfContact.name})` : selfLabel, value: "" }];
        for (const c of contacts) {
            if (!c.isSelf && partnerIds.has(c.id)) {
                base.push({ label: c.name, value: c.id });
            }
        }
        return base;
    }, [contacts, farmMetas, isIncome, t]);

    useEffect(() => {
        if (!visible) {
            return;
        }
        if (editingPayment) {
            setAmount(String(Number(editingPayment.amount)));
            setPaymentDate(String(editingPayment.paymentDate).slice(0, 10));
            setPaymentMode(editingPayment.paymentMode || PAYMENT_MODE.CASH);
            const selfContact = contacts.find((c) => c.isSelf);
            setPartnerContactId(editingPayment.partnerContactId && editingPayment.partnerContactId !== selfContact?.id ? editingPayment.partnerContactId : "");
            setReferenceNo(editingPayment.referenceNo || "");
            setNotes(editingPayment.notes || "");
        } else {
            setAmount(!unbounded && maxAmount > 0 ? String(Number(maxAmount.toFixed(2))) : "");
            setPaymentDate(getTodayIsoDate());
            setPaymentMode(PAYMENT_MODE.CASH);
            setPartnerContactId("");
            setReferenceNo("");
            setNotes("");
        }
    }, [visible, editingPayment, maxAmount, unbounded, contacts]);

    const saveMutation = useMutation({
        mutationFn: async () => {
            const amountPaise = toRupeePaise(amount);
            const maxAllowedPaise = editingPayment ? toRupeePaise(maxAmount) + toRupeePaise(editingPayment.amount) : toRupeePaise(maxAmount);
            if (amountPaise <= 0 || (!unbounded && amountPaise > maxAllowedPaise)) {
                throw new Error(isIncome ? t("validation.receivedAmountInvalid") : t("validation.paidAmountInvalid"));
            }
            if (!/^\d{4}-\d{2}-\d{2}$/.test(paymentDate.trim())) {
                throw new Error(t("validation.dateInvalid"));
            }

            if (editingPayment) {
                return paymentService.update(editingPayment.id, {
                    amount: Number(amount),
                    paymentDate: paymentDate.trim(),
                    paymentMode,
                    partnerContactId: partnerContactId || null,
                    referenceNo: referenceNo.trim() || null,
                    notes: notes.trim() || null,
                });
            }

            return paymentService.create({
                targetType,
                targetId,
                direction,
                amount: Number(amount),
                paymentDate: paymentDate.trim(),
                paymentMode,
                ...(farmYearId ? { farmYearId } : {}),
                ...(partnerContactId ? { partnerContactId } : {}),
                referenceNo: referenceNo.trim() || null,
                notes: notes.trim() || null,
            });
        },
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["expenses"] }),
                queryClient.invalidateQueries({ queryKey: ["expense", targetId] }),
                queryClient.invalidateQueries({ queryKey: ["incomes"] }),
                queryClient.invalidateQueries({ queryKey: ["income", targetId] }),
                queryClient.invalidateQueries({ queryKey: ["labours"] }),
                queryClient.invalidateQueries({ queryKey: ["labour"] }),
                queryClient.invalidateQueries({ queryKey: ["pendingDues"] }),
                queryClient.invalidateQueries({ queryKey: ["settlementCalculate"] }),
                queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
                queryClient.invalidateQueries({ queryKey: ["equipmentRentals"] }),
                queryClient.invalidateQueries({ queryKey: ["equipmentRental", targetId] }),
                queryClient.invalidateQueries({ queryKey: ["equipmentExpenses"] }),
                queryClient.invalidateQueries({ queryKey: ["equipmentExpense", targetId] }),
                queryClient.invalidateQueries({ queryKey: ["equipmentReport"] }),
            ]);
            onSuccess?.();
            onClose();
        },
        onError: (error) => {
            const message = error instanceof Error && !("response" in error) ? error.message : extractApiErrorMessage(error);
            showErrorToast(message);
        },
    });

    const effectiveMaxDisplay = editingPayment ? maxAmount + Number(editingPayment.amount || 0) : maxAmount;

    return (
        <BottomSheetModal visible={visible} onClose={onClose} maxHeightPct="88%" showToastBanner contentStyle={styles.sheetOverride}>
            <View style={styles.header}>
                <View style={styles.headerTextCol}>
                    <Text style={styles.title} numberOfLines={1}>
                        {editingPayment ? t("actions.edit") : isIncome ? t("incomes.receiveNowBtn") : t("expenses.payNowBtn")}
                    </Text>
                    <Text style={styles.subtitle} numberOfLines={1}>
                        {unbounded ? title : `${title} • ${isIncome ? t("incomes.pendingLabel") : t("expenses.pendingLabel")}: ${formatRupees(effectiveMaxDisplay)}`}
                    </Text>
                </View>
                <Pressable onPress={onClose} hitSlop={8}>
                    <X size={20} color={COLORS.textSecondary} />
                </Pressable>
            </View>

            <ScrollView style={styles.scrollArea} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
                <AppInput
                    label={isIncome ? t("incomes.receivedAmountLabel") : t("expenses.paidAmountLabel")}
                    placeholder="0"
                    keyboardType="decimal-pad"
                    prefixText="₹"
                    value={amount}
                    onChangeText={(text) => setAmount(sanitizeDecimalInput(text))}
                />

                <AppDatePicker label={t("expenses.dateLabel")} value={paymentDate} onChange={setPaymentDate} allowClear={false} />

                <Text style={styles.fieldLabel}>{t("expenses.paymentModeLabel")}</Text>
                <View style={styles.modesRow}>
                    {PAYMENT_MODES_LIST.map((mode) => {
                        const isSelected = paymentMode === mode;
                        return (
                            <Pressable key={mode} onPress={() => setPaymentMode(mode)} style={[styles.modePill, isSelected && { borderColor: themeColor, backgroundColor: themeTint }]}>
                                <Text style={[styles.modeText, isSelected && { color: themeColor }]}>{t(`expenses.paymentModes.${mode}`)}</Text>
                            </Pressable>
                        );
                    })}
                </View>

                {partnerPickerOptions.length > 1 ? (
                    <AppSelect label={isIncome ? t("incomes.receivedByLabel") : t("expenses.paidByLabel")} value={partnerContactId} options={partnerPickerOptions} onChange={setPartnerContactId} />
                ) : null}

                {!targetType.startsWith("EQUIPMENT_") ? <AppInput label={t("expenses.referenceNoLabel")} placeholder="UPI Ref / Bill No." value={referenceNo} onChangeText={setReferenceNo} /> : null}

                <AppInput label={t("expenses.notesLabel")} placeholder={t("expenses.notesPlaceholder")} value={notes} onChangeText={setNotes} />
            </ScrollView>

            <View style={styles.footer}>
                <AppButton title={t("common.save")} onPress={() => saveMutation.mutate()} loading={saveMutation.isPending} primaryColor={themeColor} />
            </View>
        </BottomSheetModal>
    );
};

const styles = StyleSheet.create({
    sheetOverride: {
        paddingHorizontal: 0,
        paddingTop: SPACING.sm,
    },
    scrollArea: {
        flexShrink: 1,
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: SPACING.md,
        paddingBottom: SPACING.sm,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.surfaceMuted,
    },
    headerTextCol: {
        flex: 1,
        marginRight: SPACING.sm,
    },
    title: {
        fontSize: FONT_SIZES.lg,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    subtitle: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "600",
        color: COLORS.textSecondary,
        marginTop: 2,
    },
    body: {
        padding: SPACING.md,
        paddingBottom: SPACING.md,
    },
    footer: {
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.sm + 2,
        borderTopWidth: 1,
        borderTopColor: COLORS.border,
        backgroundColor: COLORS.surface,
    },
    fieldLabel: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "600",
        color: COLORS.textPrimary,
        marginBottom: SPACING.xs,
    },
    modesRow: {
        flexDirection: "row",
        gap: SPACING.xs,
        marginBottom: SPACING.md,
    },
    modePill: {
        flex: 1,
        alignItems: "center",
        paddingVertical: 10,
        borderRadius: RADIUS.md,
        borderWidth: 1.5,
        borderColor: COLORS.border,
        backgroundColor: COLORS.background,
    },
    modePillActive: {
        borderColor: COLORS.primary,
        backgroundColor: COLORS.primaryTint,
    },
    modeText: {
        fontSize: FONT_SIZES.xs + 1,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    modeTextActive: {
        color: COLORS.primary,
    },
});
