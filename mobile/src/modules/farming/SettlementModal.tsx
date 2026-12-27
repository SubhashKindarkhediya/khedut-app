import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react-native";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppButton, AppDatePicker, AppInput, AppSelect, AppToastBanner, type ISelectOption } from "@/components/ui";
import { COLORS, FONT_SIZES, PAYMENT_MODE, RADIUS, SPACING } from "@/constants";
import { settlementService } from "@/services";
import { showErrorToast } from "@/store";
import type { IPartnerSettlement } from "@/types";
import { extractApiErrorMessage, extractFirstFormError, getTodayIsoDate, sanitizeDecimalInput, useKeyboardVisible } from "@/utils";
import { settlementFormSchema, type TSettlementFormValues } from "@/validations";

interface ISettlementModalProps {
    visible: boolean;
    onClose: () => void;
    farmYearId: string;
    farmId: string;
    cropId?: string | null;
    partnerOptions: ISelectOption[];
    initialFromContactId?: string;
    initialToContactId?: string;
    initialAmount?: number;
    editingSettlement?: IPartnerSettlement | null;
}

const PAYMENT_MODES_LIST = [PAYMENT_MODE.CASH, PAYMENT_MODE.UPI, PAYMENT_MODE.BANK, PAYMENT_MODE.CHEQUE] as const;

export const SettlementModal = ({
    visible,
    onClose,
    farmYearId,
    farmId,
    cropId,
    partnerOptions,
    initialFromContactId,
    initialToContactId,
    initialAmount,
    editingSettlement,
}: ISettlementModalProps) => {
    const { t } = useTranslation();
    const insets = useSafeAreaInsets();
    const isKeyboardOpen = useKeyboardVisible(visible);
    const queryClient = useQueryClient();
    const isEditMode = Boolean(editingSettlement);

    const {
        control,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm<TSettlementFormValues>({
        resolver: zodResolver(settlementFormSchema),
        defaultValues: {
            fromContactId: "",
            toContactId: "",
            amount: "",
            settledOn: getTodayIsoDate(),
            paymentMode: PAYMENT_MODE.CASH,
            referenceNo: "",
            notes: "",
        },
    });

    useEffect(() => {
        if (!visible) {
            return;
        }
        if (editingSettlement) {
            reset({
                fromContactId: editingSettlement.fromContactId,
                toContactId: editingSettlement.toContactId,
                amount: String(Number(editingSettlement.amount)),
                settledOn: String(editingSettlement.settledOn).slice(0, 10),
                paymentMode: editingSettlement.paymentMode || PAYMENT_MODE.CASH,
                referenceNo: editingSettlement.referenceNo || "",
                notes: editingSettlement.notes || "",
            });
            return;
        }
        const defaultFrom = initialFromContactId || partnerOptions[0]?.value || "";
        const defaultTo = initialToContactId || partnerOptions.find((p) => p.value !== defaultFrom)?.value || "";
        reset({
            fromContactId: defaultFrom,
            toContactId: defaultTo,
            amount: initialAmount && initialAmount > 0 ? String(Number(initialAmount.toFixed(2))) : "",
            settledOn: getTodayIsoDate(),
            paymentMode: PAYMENT_MODE.CASH,
            referenceNo: "",
            notes: "",
        });
    }, [visible, editingSettlement, initialFromContactId, initialToContactId, initialAmount, partnerOptions, reset]);

    const saveMutation = useMutation({
        mutationFn: async (values: TSettlementFormValues) => {
            if (isEditMode && editingSettlement) {
                return settlementService.update(editingSettlement.id, {
                    fromContactId: values.fromContactId,
                    toContactId: values.toContactId,
                    amount: Number(values.amount),
                    settledOn: values.settledOn,
                    paymentMode: values.paymentMode,
                    referenceNo: values.referenceNo.trim() || null,
                    notes: values.notes.trim() || null,
                });
            }

            return settlementService.create({
                farmYearId,
                farmId,
                ...(cropId ? { cropId } : {}),
                fromContactId: values.fromContactId,
                toContactId: values.toContactId,
                amount: Number(values.amount),
                settledOn: values.settledOn,
                paymentMode: values.paymentMode,
                referenceNo: values.referenceNo.trim() || null,
                notes: values.notes.trim() || null,
            });
        },
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["settlementCalculate"] }),
                queryClient.invalidateQueries({ queryKey: ["settlements"] }),
                queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
            ]);
            onClose();
        },
        onError: (error) => {
            showErrorToast(extractApiErrorMessage(error));
        },
    });

    return (
        <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.backdrop}>
                <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
                <View style={[styles.sheet, isKeyboardOpen && [styles.sheetFullScreen, { paddingTop: Math.max(insets.top, SPACING.sm) }]]}>
                    {!isKeyboardOpen ? <View style={styles.dragHandle} /> : null}
                    <View style={styles.header}>
                        <Text style={styles.title} numberOfLines={1}>
                            {isEditMode ? t("settlements.modalTitleEdit") : t("settlements.modalTitleAdd")}
                        </Text>
                        <Pressable onPress={onClose} hitSlop={8}>
                            <X size={20} color={COLORS.textSecondary} />
                        </Pressable>
                    </View>

                    <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
                        <Controller
                            control={control}
                            name="fromContactId"
                            render={({ field: { value, onChange } }) => (
                                <AppSelect
                                    label={t("settlements.fromPartnerLabel")}
                                    value={value}
                                    options={partnerOptions}
                                    onChange={onChange}
                                    error={errors.fromContactId?.message ? t(errors.fromContactId.message) : undefined}
                                />
                            )}
                        />

                        <Controller
                            control={control}
                            name="toContactId"
                            render={({ field: { value, onChange } }) => (
                                <AppSelect
                                    label={t("settlements.toPartnerLabel")}
                                    value={value}
                                    options={partnerOptions}
                                    onChange={onChange}
                                    error={errors.toContactId?.message ? t(errors.toContactId.message) : undefined}
                                />
                            )}
                        />

                        <Controller
                            control={control}
                            name="amount"
                            render={({ field: { value, onChange } }) => (
                                <AppInput
                                    label={t("settlements.amountLabel")}
                                    placeholder="0"
                                    keyboardType="decimal-pad"
                                    prefixText="₹"
                                    value={value}
                                    onChangeText={(txt) => onChange(sanitizeDecimalInput(txt))}
                                    error={errors.amount?.message ? t(errors.amount.message) : undefined}
                                />
                            )}
                        />

                        <Controller
                            control={control}
                            name="settledOn"
                            render={({ field: { value, onChange } }) => (
                                <AppDatePicker
                                    label={t("settlements.dateLabel")}
                                    value={value}
                                    onChange={onChange}
                                    allowClear={false}
                                    error={errors.settledOn?.message ? t(errors.settledOn.message) : undefined}
                                />
                            )}
                        />

                        <Text style={styles.fieldLabel}>{t("expenses.paymentModeLabel")}</Text>
                        <Controller
                            control={control}
                            name="paymentMode"
                            render={({ field: { value, onChange } }) => (
                                <View style={styles.modesRow}>
                                    {PAYMENT_MODES_LIST.map((mode) => {
                                        const isSelected = value === mode;
                                        return (
                                            <Pressable key={mode} onPress={() => onChange(mode)} style={[styles.modePill, isSelected && styles.modePillActive]}>
                                                <Text style={[styles.modeText, isSelected && styles.modeTextActive]}>{t(`expenses.paymentModes.${mode}`)}</Text>
                                            </Pressable>
                                        );
                                    })}
                                </View>
                            )}
                        />

                        <Controller
                            control={control}
                            name="referenceNo"
                            render={({ field: { value, onChange } }) => <AppInput label={t("expenses.referenceNoLabel")} placeholder="UPI Ref / Note" value={value} onChangeText={onChange} />}
                        />

                        <Controller
                            control={control}
                            name="notes"
                            render={({ field: { value, onChange } }) => (
                                <AppInput label={t("expenses.notesLabel")} placeholder={t("expenses.notesPlaceholder")} value={value} onChangeText={onChange} />
                            )}
                        />

                        <AppButton
                            title={t("common.save")}
                            onPress={handleSubmit(
                                (values) => saveMutation.mutate(values),
                                (formErrors) => {
                                    const firstKey = extractFirstFormError(formErrors);
                                    showErrorToast(firstKey ? t(firstKey) : t("validation.amountInvalid"));
                                },
                            )}
                            loading={saveMutation.isPending}
                            style={styles.saveBtn}
                        />
                    </ScrollView>
                </View>
                <AppToastBanner />
            </KeyboardAvoidingView>
        </Modal>
    );
};

const styles = StyleSheet.create({
    backdrop: {
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.45)",
        justifyContent: "flex-end",
    },
    sheet: {
        backgroundColor: COLORS.surface,
        borderTopLeftRadius: RADIUS.xl,
        borderTopRightRadius: RADIUS.xl,
        maxHeight: "90%",
    },
    sheetFullScreen: {
        flex: 1,
        maxHeight: "100%",
        borderTopLeftRadius: 0,
        borderTopRightRadius: 0,
    },
    dragHandle: {
        width: 40,
        height: 4,
        borderRadius: 2,
        backgroundColor: COLORS.border,
        alignSelf: "center",
        marginTop: SPACING.sm,
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: SPACING.sm,
        paddingHorizontal: SPACING.lg,
        paddingVertical: SPACING.md,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.surfaceMuted,
    },
    title: {
        flex: 1,
        fontSize: FONT_SIZES.lg,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    body: {
        padding: SPACING.lg,
        paddingBottom: SPACING.xxl,
    },
    fieldLabel: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textPrimary,
        marginBottom: 8,
    },
    modesRow: {
        flexDirection: "row",
        gap: 6,
        marginBottom: SPACING.md,
    },
    modePill: {
        flex: 1,
        alignItems: "center",
        paddingVertical: 8,
        borderRadius: RADIUS.md,
        backgroundColor: COLORS.surfaceMuted,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    modePillActive: {
        backgroundColor: COLORS.primaryTint,
        borderColor: COLORS.primary,
    },
    modeText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    modeTextActive: {
        color: COLORS.primary,
        fontWeight: "800",
    },
    saveBtn: {
        marginTop: SPACING.sm,
    },
});
