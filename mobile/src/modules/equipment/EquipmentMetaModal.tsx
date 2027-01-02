import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react-native";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { z } from "zod";
import { AppButton, AppInput, AppSelect, BottomSheetModal, PhoneContactPicker } from "@/components/ui";
import { COLORS, COMMON_STATUS, CONTACT_TYPE, DEFAULT_COUNTRY_CODE, DRIVER_FEE_TYPE, EQUIPMENT_META_TYPE, FONT_SIZES, RADIUS, RENTAL_BILLING_UNIT, SPACING } from "@/constants";
import { userEquipmentMetaService } from "@/services";
import { showErrorToast } from "@/store";
import type { IContact, IUserEquipmentMeta } from "@/types";
import { extractApiErrorMessage, extractFirstFormError, getActiveContactsList, sanitizeDecimalInput } from "@/utils";

interface IEquipmentMetaModalProps {
    visible: boolean;
    onClose: () => void;
    equipmentId: string;
    metaType: EQUIPMENT_META_TYPE;
    contacts: IContact[];
    editingMeta?: IUserEquipmentMeta | null;
}

const BILLING_UNITS_LIST: RENTAL_BILLING_UNIT[] = [
    RENTAL_BILLING_UNIT.VIGHA,
    RENTAL_BILLING_UNIT.HOUR,
    RENTAL_BILLING_UNIT.DAY,
    RENTAL_BILLING_UNIT.TRIP,
    RENTAL_BILLING_UNIT.PIECE,
    RENTAL_BILLING_UNIT.FIXED,
    RENTAL_BILLING_UNIT.ACRE,
];

const DRIVER_FEE_TYPES_LIST: DRIVER_FEE_TYPE[] = [DRIVER_FEE_TYPE.NONE, DRIVER_FEE_TYPE.MONTHLY_SALARY, DRIVER_FEE_TYPE.PERCENT, DRIVER_FEE_TYPE.FIXED_PER_UNIT, DRIVER_FEE_TYPE.FIXED_PER_TRIP];

const metaFormSchema = z.object({
    metaType: z.enum([EQUIPMENT_META_TYPE.RATE_CARD, EQUIPMENT_META_TYPE.DRIVER, EQUIPMENT_META_TYPE.PARTNER]),
    billingUnit: z.string(),
    defaultRate: z.string().trim(),
    contactId: z.string().trim(),
    newName: z.string().trim().max(120),
    newPhone: z.string().trim(),
    driverFeeType: z.enum([DRIVER_FEE_TYPE.NONE, DRIVER_FEE_TYPE.PERCENT, DRIVER_FEE_TYPE.FIXED_PER_UNIT, DRIVER_FEE_TYPE.FIXED_PER_TRIP, DRIVER_FEE_TYPE.MONTHLY_SALARY, DRIVER_FEE_TYPE.DAILY_WAGE]),
    driverFeeValue: z.string().trim(),
    expenseSharePct: z.string().trim(),
    incomeSharePct: z.string().trim(),
    isPrimary: z.boolean(),
    notes: z.string().trim().max(500),
});

type TMetaFormValues = z.infer<typeof metaFormSchema>;

export const EquipmentMetaModal = ({ visible, onClose, equipmentId, metaType, contacts, editingMeta }: IEquipmentMetaModalProps) => {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const isEditMode = Boolean(editingMeta);

    const {
        control,
        handleSubmit,
        reset,
        watch,
        setValue,
        formState: { errors },
    } = useForm<TMetaFormValues>({
        resolver: zodResolver(metaFormSchema),
        defaultValues: {
            metaType,
            billingUnit: RENTAL_BILLING_UNIT.VIGHA,
            defaultRate: "",
            contactId: "",
            newName: "",
            newPhone: "",
            driverFeeType: DRIVER_FEE_TYPE.NONE,
            driverFeeValue: "",
            expenseSharePct: "",
            incomeSharePct: "",
            isPrimary: true,
            notes: "",
        },
    });

    useEffect(() => {
        if (!visible) return;
        if (editingMeta) {
            reset({
                metaType: editingMeta.metaType,
                billingUnit: editingMeta.billingUnit || RENTAL_BILLING_UNIT.VIGHA,
                defaultRate: editingMeta.defaultRate !== null && editingMeta.defaultRate !== undefined ? String(Number(editingMeta.defaultRate)) : "",
                contactId: editingMeta.contactId || "",
                newName: "",
                newPhone: "",
                driverFeeType: editingMeta.driverFeeType || DRIVER_FEE_TYPE.NONE,
                driverFeeValue: editingMeta.driverFeeValue ? String(Number(editingMeta.driverFeeValue)) : "",
                expenseSharePct: editingMeta.expenseSharePct ? String(Number(editingMeta.expenseSharePct)) : "",
                incomeSharePct: editingMeta.incomeSharePct ? String(Number(editingMeta.incomeSharePct)) : "",
                isPrimary: Boolean(editingMeta.isPrimary),
                notes: editingMeta.notes || "",
            });
            return;
        }
        reset({
            metaType,
            billingUnit: RENTAL_BILLING_UNIT.VIGHA,
            defaultRate: "",
            contactId: "",
            newName: "",
            newPhone: "",
            driverFeeType: DRIVER_FEE_TYPE.NONE,
            driverFeeValue: "",
            expenseSharePct: "",
            incomeSharePct: "",
            isPrimary: metaType !== EQUIPMENT_META_TYPE.PARTNER,
            notes: "",
        });
    }, [visible, editingMeta, metaType, reset]);

    const activeMetaType = editingMeta?.metaType ?? metaType;
    const selectedContactId = watch("contactId");
    const selectedFeeType = watch("driverFeeType");

    const contactOptions = [
        { label: activeMetaType === EQUIPMENT_META_TYPE.DRIVER ? t("equipment.newDriverOption") : t("equipment.newPartnerOption"), value: "__NEW__", isAction: true },
        ...getActiveContactsList(contacts, editingMeta?.contactId)
            .filter((c) => !c.isSelf)
            .map((c) => ({
                label: c.name,
                value: c.id,
                ...(c.phone ? { subtitle: c.phone } : {}),
            })),
    ];

    const saveMutation = useMutation({
        mutationFn: async (values: TMetaFormValues) => {
            if (activeMetaType === EQUIPMENT_META_TYPE.RATE_CARD) {
                const rateNum = Number(values.defaultRate || 0);
                if (!values.defaultRate || !Number.isFinite(rateNum) || rateNum <= 0) {
                    throw new Error(t("validation.amountInvalid"));
                }
                if (isEditMode && editingMeta) {
                    return userEquipmentMetaService.update(editingMeta.id, {
                        billingUnit: values.billingUnit as RENTAL_BILLING_UNIT,
                        defaultRate: rateNum,
                        isPrimary: values.isPrimary,
                        notes: values.notes.trim() || null,
                    });
                }
                return userEquipmentMetaService.create({
                    equipmentId,
                    metaType: EQUIPMENT_META_TYPE.RATE_CARD,
                    billingUnit: values.billingUnit as RENTAL_BILLING_UNIT,
                    defaultRate: rateNum,
                    isPrimary: values.isPrimary,
                    isActive: COMMON_STATUS.ACTIVE,
                    notes: values.notes.trim() || null,
                });
            }

            if (!isEditMode && !values.contactId) {
                throw new Error(t("validation.contactRequired"));
            }
            if (!isEditMode && values.contactId === "__NEW__" && !values.newName.trim()) {
                throw new Error(t("validation.contactNameRequired"));
            }
            if (!isEditMode && values.contactId === "__NEW__" && values.newPhone.trim() && !/^[6-9]\d{9}$/.test(values.newPhone.trim())) {
                throw new Error(t("validation.phoneInvalid"));
            }

            if (activeMetaType === EQUIPMENT_META_TYPE.DRIVER) {
                const feeVal = values.driverFeeType === DRIVER_FEE_TYPE.NONE ? 0 : Number(values.driverFeeValue || 0);
                if (isEditMode && editingMeta) {
                    return userEquipmentMetaService.update(editingMeta.id, {
                        driverFeeType: values.driverFeeType,
                        driverFeeValue: feeVal,
                        isPrimary: values.isPrimary,
                        notes: values.notes.trim() || null,
                    });
                }
                return userEquipmentMetaService.create({
                    equipmentId,
                    metaType: EQUIPMENT_META_TYPE.DRIVER,
                    ...(values.contactId === "__NEW__"
                        ? {
                              contactName: values.newName.trim(),
                              ...(values.newPhone.trim() ? { contactPhone: values.newPhone.trim() } : {}),
                              contactType: CONTACT_TYPE.DRIVER,
                          }
                        : { contactId: values.contactId }),
                    driverFeeType: values.driverFeeType,
                    driverFeeValue: feeVal,
                    isPrimary: values.isPrimary,
                    isActive: COMMON_STATUS.ACTIVE,
                    notes: values.notes.trim() || null,
                });
            }

            // PARTNER
            const expPct = Number(values.expenseSharePct || 0);
            const incPct = Number(values.incomeSharePct || 0);
            if (isEditMode && editingMeta) {
                return userEquipmentMetaService.update(editingMeta.id, {
                    expenseSharePct: expPct,
                    incomeSharePct: incPct,
                    notes: values.notes.trim() || null,
                });
            }
            return userEquipmentMetaService.create({
                equipmentId,
                metaType: EQUIPMENT_META_TYPE.PARTNER,
                ...(values.contactId === "__NEW__"
                    ? {
                          contactName: values.newName.trim(),
                          ...(values.newPhone.trim() ? { contactPhone: values.newPhone.trim() } : {}),
                          contactType: CONTACT_TYPE.PARTNER,
                      }
                    : { contactId: values.contactId }),
                expenseSharePct: expPct,
                incomeSharePct: incPct,
                isActive: COMMON_STATUS.ACTIVE,
                notes: values.notes.trim() || null,
            });
        },
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["userEquipmentMetas", equipmentId] }),
                queryClient.invalidateQueries({ queryKey: ["userEquipmentContext", equipmentId] }),
                queryClient.invalidateQueries({ queryKey: ["contacts"] }),
            ]);
            onClose();
        },
        onError: (err) => {
            const msg = err instanceof Error && !("response" in err) ? err.message : extractApiErrorMessage(err);
            showErrorToast(msg);
        },
    });

    const modalTitle =
        activeMetaType === EQUIPMENT_META_TYPE.RATE_CARD
            ? t("equipment.metaTypes.RATE_CARD")
            : activeMetaType === EQUIPMENT_META_TYPE.DRIVER
              ? t("equipment.metaTypes.DRIVER")
              : t("equipment.metaTypes.PARTNER");

    return (
        <BottomSheetModal visible={visible} onClose={onClose} showToastBanner contentStyle={styles.sheetOverride}>
            <View style={styles.header}>
                <Text style={styles.title}>{modalTitle}</Text>
                <Pressable onPress={onClose} hitSlop={8}>
                    <X size={20} color={COLORS.textSecondary} />
                </Pressable>
            </View>

            <ScrollView style={styles.scrollArea} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
                {activeMetaType === EQUIPMENT_META_TYPE.RATE_CARD ? (
                    <>
                        <Text style={styles.fieldLabel}>{t("equipment.rateUnitLabel")}</Text>
                        <View style={styles.chipsWrap}>
                            {BILLING_UNITS_LIST.map((unit) => {
                                const isSelected = watch("billingUnit") === unit;
                                return (
                                    <Pressable key={unit} onPress={() => setValue("billingUnit", unit)} style={[styles.chip, isSelected && styles.chipActive]}>
                                        <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>{t(`equipment.billingUnits.${unit}`)}</Text>
                                    </Pressable>
                                );
                            })}
                        </View>

                        <Controller
                            control={control}
                            name="defaultRate"
                            render={({ field: { value, onChange } }) => (
                                <AppInput
                                    label={t("equipment.rateValueLabel")}
                                    placeholder="0"
                                    keyboardType="decimal-pad"
                                    prefixText="₹"
                                    value={value}
                                    onChangeText={(txt) => onChange(sanitizeDecimalInput(txt))}
                                    error={errors.defaultRate?.message ? t(errors.defaultRate.message) : undefined}
                                />
                            )}
                        />

                        <View style={styles.switchRow}>
                            <Text style={styles.switchLabel}>{t("equipment.makePrimaryLabel")}</Text>
                            <Controller
                                control={control}
                                name="isPrimary"
                                render={({ field: { value, onChange } }) => (
                                    <Switch value={value} onValueChange={onChange} trackColor={{ false: COLORS.border, true: COLORS.equipmentPrimary }} thumbColor={COLORS.surface} />
                                )}
                            />
                        </View>
                    </>
                ) : (
                    <>
                        {!isEditMode ? (
                            <>
                                <Controller
                                    control={control}
                                    name="contactId"
                                    render={({ field: { value, onChange } }) => (
                                        <AppSelect
                                            label={activeMetaType === EQUIPMENT_META_TYPE.DRIVER ? t("equipment.driverContactLabel") : t("equipment.partnerContactLabel")}
                                            value={value}
                                            options={contactOptions}
                                            onChange={onChange}
                                            searchable
                                        />
                                    )}
                                />

                                {selectedContactId === "__NEW__" ? (
                                    <View style={styles.newContactBox}>
                                        <PhoneContactPicker
                                            existingContacts={contacts}
                                            onSelectExistingContact={(matched) => {
                                                setValue("contactId", matched.id);
                                                setValue("newName", "");
                                                setValue("newPhone", "");
                                            }}
                                            onPick={({ name, phone }) => {
                                                setValue("newName", name);
                                                setValue("newPhone", phone);
                                            }}
                                        />
                                        <Controller
                                            control={control}
                                            name="newName"
                                            render={({ field: { value, onChange } }) => (
                                                <AppInput
                                                    label={t("contacts.nameLabel")}
                                                    placeholder={activeMetaType === EQUIPMENT_META_TYPE.DRIVER ? t("equipment.driverNamePlaceholder") : t("contacts.namePlaceholder")}
                                                    value={value}
                                                    onChangeText={onChange}
                                                    enableVoice
                                                />
                                            )}
                                        />
                                        <Controller
                                            control={control}
                                            name="newPhone"
                                            render={({ field: { value, onChange } }) => (
                                                <AppInput
                                                    label={t("equipment.newPartyPhoneLabel")}
                                                    placeholder={t("contacts.phonePlaceholder")}
                                                    prefixText={DEFAULT_COUNTRY_CODE}
                                                    keyboardType="phone-pad"
                                                    maxLength={10}
                                                    value={value}
                                                    onChangeText={(txt) => onChange(txt.replace(/[^0-9]/g, ""))}
                                                />
                                            )}
                                        />
                                        <Text style={styles.hintText}>{t("equipment.newPhoneHint")}</Text>
                                    </View>
                                ) : null}
                            </>
                        ) : null}

                        {activeMetaType === EQUIPMENT_META_TYPE.DRIVER ? (
                            <>
                                <Text style={styles.fieldLabel}>{t("equipment.driverFeeTypeLabel")}</Text>
                                <View style={styles.chipsWrap}>
                                    {DRIVER_FEE_TYPES_LIST.map((ft) => {
                                        const isSelected = selectedFeeType === ft;
                                        return (
                                            <Pressable key={ft} onPress={() => setValue("driverFeeType", ft)} style={[styles.chip, isSelected && styles.chipActive]}>
                                                <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>{t(`equipment.driverFeeTypes.${ft}`)}</Text>
                                            </Pressable>
                                        );
                                    })}
                                </View>

                                {selectedFeeType !== DRIVER_FEE_TYPE.NONE ? (
                                    <Controller
                                        control={control}
                                        name="driverFeeValue"
                                        render={({ field: { value, onChange } }) => (
                                            <AppInput
                                                label={
                                                    selectedFeeType === DRIVER_FEE_TYPE.PERCENT
                                                        ? t("equipment.driverFeeRatePercentLabel")
                                                        : selectedFeeType === DRIVER_FEE_TYPE.FIXED_PER_UNIT
                                                          ? t("equipment.driverFeeRateUnitLabel")
                                                          : selectedFeeType === DRIVER_FEE_TYPE.FIXED_PER_TRIP
                                                            ? t("equipment.driverFeeRateTripLabel")
                                                            : t("equipment.driverFeeRateMonthlyLabel")
                                                }
                                                placeholder="0"
                                                keyboardType="decimal-pad"
                                                prefixText={selectedFeeType === DRIVER_FEE_TYPE.PERCENT ? "%" : "₹"}
                                                value={value}
                                                onChangeText={(txt) => onChange(sanitizeDecimalInput(txt))}
                                            />
                                        )}
                                    />
                                ) : null}

                                {selectedFeeType === DRIVER_FEE_TYPE.MONTHLY_SALARY ? <Text style={styles.hintText}>{t("equipment.driverMonthlySalaryNote")}</Text> : null}

                                <View style={styles.switchRow}>
                                    <Text style={styles.switchLabel}>{t("equipment.makePrimaryLabel")}</Text>
                                    <Controller
                                        control={control}
                                        name="isPrimary"
                                        render={({ field: { value, onChange } }) => (
                                            <Switch value={value} onValueChange={onChange} trackColor={{ false: COLORS.border, true: COLORS.equipmentPrimary }} thumbColor={COLORS.surface} />
                                        )}
                                    />
                                </View>
                            </>
                        ) : (
                            <View style={styles.row}>
                                <View style={styles.col}>
                                    <Controller
                                        control={control}
                                        name="expenseSharePct"
                                        render={({ field: { value, onChange } }) => (
                                            <AppInput
                                                label={t("equipment.expenseShareLabel")}
                                                placeholder="50"
                                                keyboardType="decimal-pad"
                                                value={value}
                                                onChangeText={(txt) => onChange(sanitizeDecimalInput(txt))}
                                            />
                                        )}
                                    />
                                </View>
                                <View style={styles.col}>
                                    <Controller
                                        control={control}
                                        name="incomeSharePct"
                                        render={({ field: { value, onChange } }) => (
                                            <AppInput
                                                label={t("equipment.incomeShareLabel")}
                                                placeholder="50"
                                                keyboardType="decimal-pad"
                                                value={value}
                                                onChangeText={(txt) => onChange(sanitizeDecimalInput(txt))}
                                            />
                                        )}
                                    />
                                </View>
                            </View>
                        )}
                    </>
                )}

                <Controller
                    control={control}
                    name="notes"
                    render={({ field: { value, onChange } }) => <AppInput label={t("expenses.notesLabel")} placeholder={t("expenses.notesPlaceholder")} value={value} onChangeText={onChange} />}
                />
            </ScrollView>

            <View style={styles.footer}>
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
                    primaryColor={COLORS.equipmentPrimary}
                />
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
        borderBottomColor: COLORS.border,
    },
    title: {
        fontSize: FONT_SIZES.lg,
        fontWeight: "800",
        color: COLORS.textPrimary,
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
        fontWeight: "700",
        color: COLORS.textPrimary,
        marginBottom: SPACING.xs + 2,
    },
    chipsWrap: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
        marginBottom: SPACING.md,
    },
    chip: {
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.surfaceMuted,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    chipActive: {
        backgroundColor: COLORS.equipmentPrimaryTint,
        borderColor: COLORS.equipmentPrimary,
    },
    chipText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    chipTextActive: {
        color: COLORS.equipmentPrimary,
        fontWeight: "800",
    },
    switchRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        backgroundColor: COLORS.background,
        borderRadius: RADIUS.md,
        borderWidth: 1,
        borderColor: COLORS.border,
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.sm,
        marginBottom: SPACING.md,
    },
    switchLabel: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    newContactBox: {
        marginTop: -SPACING.xs,
        marginBottom: SPACING.sm,
    },
    hintText: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        lineHeight: 18,
        marginTop: -SPACING.xs,
        marginBottom: SPACING.sm,
    },
    row: {
        flexDirection: "row",
        gap: SPACING.sm,
    },
    col: {
        flex: 1,
    },
});
