import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, Trash2 } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { AppCard, AppDatePicker, AppInput, AppSelect, FormStickyFooter, type ISelectOption, PhoneContactPicker, ScreenWrapper, ViewingOldYearBanner } from "@/components/ui";
import { COLORS, CONTACT_TYPE, DEFAULT_COUNTRY_CODE, EQUIPMENT_EXPENSE_CATEGORY, EQUIPMENT_META_TYPE, FONT_SIZES, ITEM_UNIT, PAYMENT_MODE, RADIUS, SPACING, TOUCH_TARGET } from "@/constants";
import { BillPhotosField } from "@/modules/farming/BillPhotosField";
import { contactService, equipmentExpenseService, equipmentService, userEquipmentMetaService } from "@/services";
import { showErrorToast, showSuccessToast, useAppStore } from "@/store";
import type { ICreateEquipmentExpensePayload, IUpdateEquipmentExpensePayload } from "@/types";
import { extractApiErrorMessage, extractFirstFormError, formatRupees, getActiveContactsList, getTodayIsoDate, sanitizeDecimalInput } from "@/utils";
import { equipmentExpenseFormSchema, type TEquipmentExpenseFormValues, toRupeePaise } from "@/validations";

const EXPENSE_CATEGORIES_LIST: EQUIPMENT_EXPENSE_CATEGORY[] = [
    EQUIPMENT_EXPENSE_CATEGORY.DIESEL,
    EQUIPMENT_EXPENSE_CATEGORY.REPAIR,
    EQUIPMENT_EXPENSE_CATEGORY.SERVICE,
    EQUIPMENT_EXPENSE_CATEGORY.PARTS,
    EQUIPMENT_EXPENSE_CATEGORY.TYRE,
    EQUIPMENT_EXPENSE_CATEGORY.INSURANCE,
    EQUIPMENT_EXPENSE_CATEGORY.DRIVER_SALARY,
    EQUIPMENT_EXPENSE_CATEGORY.OTHER,
];

const UNITS_LIST: ITEM_UNIT[] = [ITEM_UNIT.LITRE, ITEM_UNIT.ML, ITEM_UNIT.KG, ITEM_UNIT.PIECE, ITEM_UNIT.BAG, ITEM_UNIT.QUINTAL, ITEM_UNIT.TON, ITEM_UNIT.HOUR, ITEM_UNIT.DAY, ITEM_UNIT.OTHER];

const PAYMENT_MODES_LIST: PAYMENT_MODE[] = [PAYMENT_MODE.CASH, PAYMENT_MODE.UPI, PAYMENT_MODE.BANK, PAYMENT_MODE.CHEQUE];

export default function EquipmentExpenseFormScreen() {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const {
        id,
        equipmentId: initialEquipmentId,
        category: initialCategory,
        contactId: initialContactId,
    } = useLocalSearchParams<{ id?: string; equipmentId?: string; category?: string; contactId?: string }>();
    const isEditMode = Boolean(id);
    const activeFarmYear = useAppStore((state) => state.activeFarmYear);
    const resolvedInitialCategory =
        initialCategory && EXPENSE_CATEGORIES_LIST.includes(initialCategory as EQUIPMENT_EXPENSE_CATEGORY) ? (initialCategory as EQUIPMENT_EXPENSE_CATEGORY) : EQUIPMENT_EXPENSE_CATEGORY.DIESEL;

    const [formErrorBanner, setFormErrorBanner] = useState<string | null>(null);

    const { data: existingExpense, isLoading: isLoadingExisting } = useQuery({
        queryKey: ["equipmentExpense", id],
        queryFn: () => equipmentExpenseService.getById(id as string),
        enabled: isEditMode,
    });

    const { data: equipments = [] } = useQuery({
        queryKey: ["equipments"],
        queryFn: () => equipmentService.getAll(),
    });

    const { data: contacts = [] } = useQuery({
        queryKey: ["contacts"],
        queryFn: () => contactService.getAll(),
    });

    const {
        control,
        handleSubmit,
        reset,
        watch,
        setValue,
        formState: { errors },
    } = useForm<TEquipmentExpenseFormValues>({
        resolver: zodResolver(equipmentExpenseFormSchema),
        defaultValues: {
            isEditMode,
            farmYearId: activeFarmYear?.id || "",
            equipmentId: initialEquipmentId || "",
            category: resolvedInitialCategory,
            expenseDate: getTodayIsoDate(),
            title: "",
            qty: "",
            unit: "",
            rate: "",
            totalAmount: "",
            contactId: initialContactId || "",
            newContactName: "",
            newContactPhone: "",
            paymentChoice: "FULL",
            paidAmount: "",
            paymentMode: PAYMENT_MODE.CASH,
            paidByContactId: "",
            attachmentUrls: [],
            notes: "",
        },
    });

    const watchedEquipId = watch("equipmentId");
    const watchedCategory = watch("category") as EQUIPMENT_EXPENSE_CATEGORY;
    const watchedQty = watch("qty");
    const watchedUnit = watch("unit");
    const watchedRate = watch("rate");
    const watchedContactId = watch("contactId");
    const watchedPaymentChoice = watch("paymentChoice");
    const watchedFarmYearId = watch("farmYearId") || activeFarmYear?.id;

    const { data: equipmentContext } = useQuery({
        queryKey: ["userEquipmentContext", watchedEquipId, watchedFarmYearId],
        queryFn: () => userEquipmentMetaService.getContext({ equipmentId: watchedEquipId, farmYearId: watchedFarmYearId || undefined }),
        enabled: Boolean(watchedEquipId),
    });

    useEffect(() => {
        if (!isEditMode && !watchedEquipId && equipments.length === 1) {
            setValue("equipmentId", equipments[0].id);
        }
    }, [isEditMode, watchedEquipId, equipments, setValue]);

    useEffect(() => {
        if (!isEditMode || !existingExpense) {
            return;
        }
        reset({
            isEditMode: true,
            farmYearId: existingExpense.farmYearId || activeFarmYear?.id || "",
            equipmentId: existingExpense.equipmentId,
            category: existingExpense.category,
            expenseDate: String(existingExpense.expenseDate).slice(0, 10),
            title: existingExpense.title,
            qty: existingExpense.qty !== null && existingExpense.qty !== undefined ? String(Number(existingExpense.qty)) : "",
            unit: existingExpense.unit || "",
            rate: existingExpense.rate !== null && existingExpense.rate !== undefined ? String(Number(existingExpense.rate)) : "",
            totalAmount: String(Number(existingExpense.totalAmount || 0)),
            contactId: existingExpense.contactId || "",
            newContactName: "",
            newContactPhone: "",
            paymentChoice: "FULL",
            paidAmount: "",
            paymentMode: PAYMENT_MODE.CASH,
            paidByContactId: "",
            attachmentUrls: existingExpense.attachmentUrls || [],
            notes: existingExpense.notes || "",
        });
    }, [isEditMode, existingExpense, activeFarmYear?.id, reset]);

    const recalcTotal = (qtyStr: string, rateStr: string) => {
        const q = Number(qtyStr || 0);
        const r = Number(rateStr || 0);
        if (q > 0 && r > 0) {
            setValue("totalAmount", String(Math.round(q * r * 100) / 100));
        }
    };

    const equipmentOptions: ISelectOption[] = useMemo(
        () =>
            equipments.map((e) => ({
                label: e.name,
                value: e.id,
                ...(e.brandModel ? { subtitle: e.brandModel } : {}),
                badge: t(`equipment.categories.${e.category}`),
            })),
        [equipments, t],
    );

    const unitOptions = useMemo(() => [{ label: "-", value: "" }, ...UNITS_LIST.map((u) => ({ label: t(`expenses.units.${u}`), value: u }))], [t]);

    const activeContacts = useMemo(() => getActiveContactsList(contacts).filter((c) => !c.isSelf), [contacts]);

    const contactOptions: ISelectOption[] = useMemo(() => {
        const isSalary = watchedCategory === EQUIPMENT_EXPENSE_CATEGORY.DRIVER_SALARY;
        const driverIds = new Set((equipmentContext?.records || []).filter((r) => r.metaType === EQUIPMENT_META_TYPE.DRIVER && r.contactId).map((r) => r.contactId as string));
        const sortedContacts = [...activeContacts].sort((a, b) => {
            if (isSalary) {
                const aIsDrv = driverIds.has(a.id) || a.contactType === CONTACT_TYPE.DRIVER ? 0 : 1;
                const bIsDrv = driverIds.has(b.id) || b.contactType === CONTACT_TYPE.DRIVER ? 0 : 1;
                return aIsDrv - bIsDrv || a.name.localeCompare(b.name);
            }
            const aIsShop = a.contactType === CONTACT_TYPE.SHOP ? 0 : 1;
            const bIsShop = b.contactType === CONTACT_TYPE.SHOP ? 0 : 1;
            return aIsShop - bIsShop || a.name.localeCompare(b.name);
        });

        const base: ISelectOption[] = isSalary
            ? [{ label: t("equipment.newDriverOption"), value: "__NEW__", isAction: true }]
            : [
                  { label: t("equipment.noVendorOptional"), value: "", isMuted: true },
                  { label: t("equipment.newVendorOption"), value: "__NEW__", isAction: true },
              ];

        for (const c of sortedContacts) {
            base.push({
                label: c.name,
                value: c.id,
                ...(c.phone ? { subtitle: c.phone } : {}),
            });
        }
        return base;
    }, [activeContacts, equipmentContext, watchedCategory, t]);

    const partnerPayerOptions = useMemo(() => {
        const partners = (equipmentContext?.records || []).filter((r) => r.metaType === EQUIPMENT_META_TYPE.PARTNER && r.contactId);
        const selfContact = contacts.find((c) => c.isSelf);
        const base = [{ label: selfContact ? `${t("expenses.paidBySelf")} (${selfContact.name})` : t("expenses.paidBySelf"), value: "" }];
        for (const p of partners) {
            const c = contacts.find((x) => x.id === p.contactId);
            if (c && !c.isSelf) {
                base.push({ label: c.name, value: c.id });
            }
        }
        return base;
    }, [equipmentContext, contacts, t]);

    const saveMutation = useMutation({
        mutationFn: async (values: TEquipmentExpenseFormValues) => {
            const qtyNum = values.qty ? Number(values.qty) : null;
            const rateNum = values.rate ? Number(values.rate) : null;
            const computedAmt = qtyNum && rateNum ? Math.round(qtyNum * rateNum * 100) / 100 : 0;
            const totalAmt = Number(values.totalAmount || 0) > 0 ? Number(values.totalAmount) : computedAmt;

            if (isEditMode && existingExpense) {
                const paidPaise = toRupeePaise(existingExpense.paidAmount);
                if (toRupeePaise(totalAmt) < paidPaise) {
                    throw new Error(t("equipment.minExpenseTotalEditHint", { amount: formatRupees(existingExpense.paidAmount) }));
                }
            }

            const defaultNewType = values.category === EQUIPMENT_EXPENSE_CATEGORY.DRIVER_SALARY ? CONTACT_TYPE.DRIVER : CONTACT_TYPE.SHOP;

            const basePayload: Omit<ICreateEquipmentExpensePayload, "paidAmount" | "paidByContactId" | "paymentMode"> = {
                farmYearId: values.farmYearId || activeFarmYear?.id || null,
                equipmentId: values.equipmentId,
                ...(values.contactId === "__NEW__"
                    ? {
                          contactName: values.newContactName.trim(),
                          contactPhone: values.newContactPhone.trim() || null,
                          contactType: defaultNewType,
                      }
                    : { contactId: values.contactId || null }),
                category: values.category as EQUIPMENT_EXPENSE_CATEGORY,
                expenseDate: values.expenseDate.trim(),
                title: values.title.trim(),
                qty: qtyNum,
                unit: (values.unit as ITEM_UNIT) || null,
                rate: rateNum,
                totalAmount: totalAmt,
                attachmentUrls: values.attachmentUrls,
                notes: values.notes.trim() || null,
            };

            if (isEditMode && id) {
                const updatePayload: IUpdateEquipmentExpensePayload = basePayload;
                return equipmentExpenseService.update(id, updatePayload);
            }

            const initialPaid = values.paymentChoice === "FULL" ? totalAmt : values.paymentChoice === "PARTIAL" ? Number(values.paidAmount || 0) : 0;
            const createPayload: ICreateEquipmentExpensePayload = {
                ...basePayload,
                paidAmount: initialPaid,
                ...(initialPaid > 0
                    ? {
                          paymentMode: values.paymentMode,
                          ...(values.paidByContactId ? { paidByContactId: values.paidByContactId } : {}),
                      }
                    : {}),
            };
            return equipmentExpenseService.create(createPayload);
        },
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["equipmentExpenses"] }),
                queryClient.invalidateQueries({ queryKey: ["equipmentExpense", id] }),
                queryClient.invalidateQueries({ queryKey: ["equipmentReport"] }),
                queryClient.invalidateQueries({ queryKey: ["contacts"] }),
            ]);
            showSuccessToast(isEditMode ? t("common.updated") : t("common.saved"));
            router.back();
        },
        onError: (error) => {
            const msg = error instanceof Error && !("response" in error) ? error.message : extractApiErrorMessage(error);
            setFormErrorBanner(msg);
            showErrorToast(msg);
        },
    });

    const deleteMutation = useMutation({
        mutationFn: () => equipmentExpenseService.remove(id as string),
        onSuccess: async () => {
            await Promise.all([queryClient.invalidateQueries({ queryKey: ["equipmentExpenses"] }), queryClient.invalidateQueries({ queryKey: ["equipmentReport"] })]);
            showSuccessToast(t("common.deleted"));
            router.back();
        },
        onError: (error) => {
            showErrorToast(extractApiErrorMessage(error));
        },
    });

    const handleFormSubmit = handleSubmit(
        (values) => {
            setFormErrorBanner(null);
            saveMutation.mutate(values);
        },
        (formErrors) => {
            const key = extractFirstFormError(formErrors);
            const msg = key ? t(key) : null;
            setFormErrorBanner(msg);
            if (msg) {
                showErrorToast(msg);
            }
        },
    );

    const handleDelete = () => {
        Alert.alert(t("actions.delete"), t("equipment.deleteExpenseConfirm", { title: existingExpense?.title || "" }), [
            { text: t("common.no"), style: "cancel" },
            { text: t("common.yes"), style: "destructive", onPress: () => deleteMutation.mutate() },
        ]);
    };

    return (
        <ScreenWrapper
            padded={false}
            footer={
                !isLoadingExisting ? (
                    <FormStickyFooter
                        isEditMode={isEditMode}
                        onCancel={() => router.back()}
                        saveTitle={isEditMode ? t("common.save") : t("equipment.addExpense")}
                        onSave={handleFormSubmit}
                        loading={saveMutation.isPending}
                        primaryColor={COLORS.equipmentPrimary}
                    />
                ) : undefined
            }
        >
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
                    <ArrowLeft size={22} color={COLORS.textPrimary} />
                </Pressable>
                <Text style={styles.headerTitle} numberOfLines={1}>
                    {isEditMode ? t("equipment.editExpense") : t("equipment.addExpense")}
                </Text>
                {isEditMode ? (
                    <Pressable onPress={handleDelete} style={styles.deleteIconBtn} hitSlop={8}>
                        <Trash2 size={18} color={COLORS.danger} />
                    </Pressable>
                ) : null}
            </View>

            {isLoadingExisting ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={COLORS.equipmentPrimary} />
                </View>
            ) : (
                <ScrollView style={styles.flexOne} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                    <ViewingOldYearBanner />

                    {formErrorBanner ? (
                        <View style={styles.errorBanner}>
                            <Text style={styles.errorBannerText}>{formErrorBanner}</Text>
                        </View>
                    ) : null}

                    <AppCard style={styles.card}>
                        <Controller
                            control={control}
                            name="equipmentId"
                            render={({ field: { value, onChange } }) => (
                                <AppSelect
                                    label={t("equipment.selectEquipment")}
                                    value={value}
                                    options={equipmentOptions}
                                    onChange={onChange}
                                    error={errors.equipmentId?.message ? t(errors.equipmentId.message) : undefined}
                                />
                            )}
                        />

                        <Text style={styles.fieldLabel}>{t("equipment.expenseCategoryLabel")}</Text>
                        <View style={styles.pillsRow}>
                            {EXPENSE_CATEGORIES_LIST.map((cat) => {
                                const isSelected = watchedCategory === cat;
                                return (
                                    <Pressable key={cat} onPress={() => setValue("category", cat)} style={[styles.pill, isSelected && styles.pillActive]}>
                                        <Text style={[styles.pillText, isSelected && styles.pillTextActive]}>{t(`equipment.expenseCategories.${cat}`)}</Text>
                                    </Pressable>
                                );
                            })}
                        </View>

                        <Controller
                            control={control}
                            name="title"
                            render={({ field: { value, onChange } }) => (
                                <AppInput
                                    label={t("equipment.expenseTitleLabel")}
                                    placeholder={t("equipment.expenseTitlePlaceholder")}
                                    value={value}
                                    onChangeText={onChange}
                                    enableVoice
                                    error={errors.title?.message ? t(errors.title.message) : undefined}
                                />
                            )}
                        />

                        <Controller
                            control={control}
                            name="expenseDate"
                            render={({ field: { value, onChange } }) => (
                                <AppDatePicker
                                    label={t("equipment.expenseDateLabel")}
                                    value={value}
                                    onChange={onChange}
                                    allowClear={false}
                                    error={errors.expenseDate?.message ? t(errors.expenseDate.message) : undefined}
                                />
                            )}
                        />
                    </AppCard>

                    <AppCard style={styles.card}>
                        <Text style={styles.sectionTitle}>{t("expenses.amountSectionTitle")}</Text>

                        <View style={styles.twoColRow}>
                            <View style={styles.flexOne}>
                                <Controller
                                    control={control}
                                    name="qty"
                                    render={({ field: { value, onChange } }) => (
                                        <AppInput
                                            label={t("expenses.qtyLabel")}
                                            placeholder="0"
                                            keyboardType="decimal-pad"
                                            value={value}
                                            onChangeText={(txt) => {
                                                const clean = sanitizeDecimalInput(txt);
                                                onChange(clean);
                                                recalcTotal(clean, watchedRate);
                                            }}
                                            error={errors.qty?.message ? t(errors.qty.message) : undefined}
                                        />
                                    )}
                                />
                            </View>
                            <View style={styles.flexOne}>
                                <Controller
                                    control={control}
                                    name="unit"
                                    render={({ field: { value, onChange } }) => <AppSelect label={t("expenses.unitLabel")} value={value} options={unitOptions} onChange={onChange} />}
                                />
                            </View>
                        </View>

                        <Text style={styles.rateNoteBox}>{watchedUnit ? t("expenses.rateUnitNote", { unit: t(`expenses.units.${watchedUnit}`) }) : t("expenses.rateGenericNote")}</Text>

                        <View style={styles.twoColRow}>
                            <View style={styles.flexOne}>
                                <Controller
                                    control={control}
                                    name="rate"
                                    render={({ field: { value, onChange } }) => (
                                        <AppInput
                                            label={t("equipment.rateLabel")}
                                            placeholder="0"
                                            keyboardType="decimal-pad"
                                            prefixText="₹"
                                            value={value}
                                            onChangeText={(txt) => {
                                                const clean = sanitizeDecimalInput(txt);
                                                onChange(clean);
                                                recalcTotal(watchedQty, clean);
                                            }}
                                            error={errors.rate?.message ? t(errors.rate.message) : undefined}
                                        />
                                    )}
                                />
                            </View>
                            <View style={styles.flexOne}>
                                <Controller
                                    control={control}
                                    name="totalAmount"
                                    render={({ field: { value, onChange } }) => (
                                        <AppInput
                                            label={t("expenses.totalAmountLabel")}
                                            placeholder="0"
                                            keyboardType="decimal-pad"
                                            prefixText="₹"
                                            value={value}
                                            onChangeText={(txt) => onChange(sanitizeDecimalInput(txt))}
                                            error={errors.totalAmount?.message ? t(errors.totalAmount.message) : undefined}
                                        />
                                    )}
                                />
                            </View>
                        </View>

                        {Number(watchedQty || 0) > 0 && Number(watchedRate || 0) > 0 ? (
                            <Text style={styles.calcFormulaLine}>
                                {t("expenses.qtyRateCalcPreview", {
                                    qty: watchedQty,
                                    unit: watchedUnit ? t(`expenses.units.${watchedUnit}`) : "",
                                    rate: formatRupees(watchedRate),
                                    total: formatRupees(Number(watchedQty) * Number(watchedRate)),
                                })}
                            </Text>
                        ) : null}

                        <Controller
                            control={control}
                            name="contactId"
                            render={({ field: { value, onChange } }) => (
                                <AppSelect
                                    label={t("equipment.vendorOrDriverLabel")}
                                    value={value}
                                    options={contactOptions}
                                    onChange={onChange}
                                    searchable
                                    error={errors.contactId?.message ? t(errors.contactId.message) : undefined}
                                />
                            )}
                        />

                        {watchedContactId === "__NEW__" ? (
                            <>
                                <PhoneContactPicker
                                    existingContacts={contacts}
                                    onSelectExistingContact={(c) => {
                                        setValue("contactId", c.id, { shouldValidate: true });
                                        setValue("newContactName", "");
                                        setValue("newContactPhone", "");
                                    }}
                                    onPick={(picked) => {
                                        setValue("newContactName", picked.name, { shouldValidate: true });
                                        setValue("newContactPhone", picked.phone, { shouldValidate: true });
                                    }}
                                />
                                <Controller
                                    control={control}
                                    name="newContactName"
                                    render={({ field: { value, onChange } }) => (
                                        <AppInput
                                            label={t("equipment.newPartyNameLabel")}
                                            placeholder={t("contacts.namePlaceholder")}
                                            value={value}
                                            onChangeText={onChange}
                                            enableVoice
                                            error={errors.newContactName?.message ? t(errors.newContactName.message) : undefined}
                                        />
                                    )}
                                />
                                <Controller
                                    control={control}
                                    name="newContactPhone"
                                    render={({ field: { value, onChange } }) => (
                                        <AppInput
                                            label={t("equipment.newPartyPhoneLabel")}
                                            placeholder={t("contacts.phonePlaceholder")}
                                            prefixText={DEFAULT_COUNTRY_CODE}
                                            keyboardType="phone-pad"
                                            maxLength={10}
                                            value={value}
                                            onChangeText={(txt) => onChange(txt.replace(/[^0-9]/g, ""))}
                                            error={errors.newContactPhone?.message ? t(errors.newContactPhone.message) : undefined}
                                        />
                                    )}
                                />
                                <Text style={styles.hintText}>{t("equipment.newPhoneHint")}</Text>
                            </>
                        ) : null}
                    </AppCard>

                    {!isEditMode ? (
                        <AppCard style={styles.card}>
                            <Text style={styles.fieldLabel}>{t("expenses.paymentSectionTitle")}</Text>
                            <View style={styles.pillsRow}>
                                {(["FULL", "PARTIAL", "UNPAID"] as const).map((choice) => {
                                    const isSelected = watchedPaymentChoice === choice;
                                    return (
                                        <Pressable key={choice} onPress={() => setValue("paymentChoice", choice)} style={[styles.pill, isSelected && styles.pillActive]}>
                                            <Text style={[styles.pillText, isSelected && styles.pillTextActive]}>{t(`expenses.paymentChoices.${choice}`)}</Text>
                                        </Pressable>
                                    );
                                })}
                            </View>

                            {watchedPaymentChoice === "PARTIAL" ? (
                                <Controller
                                    control={control}
                                    name="paidAmount"
                                    render={({ field: { value, onChange } }) => (
                                        <AppInput
                                            label={t("expenses.paidAmountLabel")}
                                            placeholder="0"
                                            keyboardType="decimal-pad"
                                            prefixText="₹"
                                            value={value}
                                            onChangeText={(txt) => onChange(sanitizeDecimalInput(txt))}
                                            error={errors.paidAmount?.message ? t(errors.paidAmount.message) : undefined}
                                        />
                                    )}
                                />
                            ) : null}

                            {watchedPaymentChoice !== "UNPAID" ? (
                                <>
                                    <Text style={styles.fieldLabel}>{t("expenses.paymentModeLabel")}</Text>
                                    <Controller
                                        control={control}
                                        name="paymentMode"
                                        render={({ field: { value, onChange } }) => (
                                            <View style={styles.pillsRow}>
                                                {PAYMENT_MODES_LIST.map((mode) => {
                                                    const isSelected = value === mode;
                                                    return (
                                                        <Pressable key={mode} onPress={() => onChange(mode)} style={[styles.pill, isSelected && styles.pillActive]}>
                                                            <Text style={[styles.pillText, isSelected && styles.pillTextActive]}>{t(`expenses.paymentModes.${mode}`)}</Text>
                                                        </Pressable>
                                                    );
                                                })}
                                            </View>
                                        )}
                                    />

                                    {partnerPayerOptions.length > 1 ? (
                                        <Controller
                                            control={control}
                                            name="paidByContactId"
                                            render={({ field: { value, onChange } }) => <AppSelect label={t("expenses.paidByLabel")} value={value} options={partnerPayerOptions} onChange={onChange} />}
                                        />
                                    ) : null}
                                </>
                            ) : null}
                        </AppCard>
                    ) : null}

                    <AppCard style={styles.card}>
                        <Controller
                            control={control}
                            name="attachmentUrls"
                            render={({ field: { value, onChange } }) => <BillPhotosField label={t("expenses.billPhotosLabel")} urls={value} onChange={onChange} />}
                        />

                        <Controller
                            control={control}
                            name="notes"
                            render={({ field: { value, onChange } }) => (
                                <AppInput label={t("expenses.notesLabel")} placeholder={t("expenses.notesPlaceholder")} multiline numberOfLines={3} value={value} onChangeText={onChange} enableVoice />
                            )}
                        />
                    </AppCard>
                </ScrollView>
            )}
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
    deleteIconBtn: {
        width: 36,
        height: 36,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.dangerTint,
        justifyContent: "center",
        alignItems: "center",
    },
    center: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
    },
    content: {
        padding: SPACING.md,
        paddingBottom: SPACING.xl,
        gap: SPACING.md,
    },
    errorBanner: {
        backgroundColor: COLORS.dangerTint,
        borderRadius: RADIUS.md,
        padding: SPACING.sm,
        borderWidth: 1,
        borderColor: COLORS.danger,
    },
    errorBannerText: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.danger,
    },
    card: {
        padding: SPACING.md,
        gap: SPACING.sm,
    },
    newContactBox: {
        backgroundColor: COLORS.surfaceMuted,
        borderRadius: RADIUS.md,
        padding: SPACING.sm,
        gap: SPACING.sm,
    },
    fieldLabel: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    sectionTitle: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    rateNoteBox: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "600",
        color: COLORS.warning,
        backgroundColor: COLORS.warningTint,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 6,
        borderRadius: RADIUS.sm,
    },
    calcFormulaLine: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.equipmentPrimary,
        backgroundColor: COLORS.equipmentPrimaryTint,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 6,
        borderRadius: RADIUS.sm,
    },
    hintText: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        lineHeight: 18,
    },
    pillsRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: SPACING.xs,
    },
    pill: {
        borderRadius: RADIUS.pill,
        borderWidth: 1,
        borderColor: COLORS.border,
        backgroundColor: COLORS.surfaceMuted,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 7,
    },
    pillActive: {
        backgroundColor: COLORS.equipmentPrimary,
        borderColor: COLORS.equipmentPrimary,
    },
    pillText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    pillTextActive: {
        color: COLORS.textOnPrimary,
    },
    twoColRow: {
        flexDirection: "row",
        gap: SPACING.sm,
    },
    flexOne: {
        flex: 1,
    },
});
