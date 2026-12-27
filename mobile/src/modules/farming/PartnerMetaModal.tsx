import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, X } from "lucide-react-native";
import { useEffect, useMemo } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppButton, AppInput, AppSelect, AppToastBanner, type ISelectOption, PhoneContactPicker } from "@/components/ui";
import {
    type AREA_UNIT,
    BHAG_SHARE_PRESETS,
    COLORS,
    CONTACT_TYPE,
    DEFAULT_COUNTRY_CODE,
    EXPENSE_CATEGORY,
    FONT_SIZES,
    LAND_TYPE,
    META_MEMBER_TYPE,
    META_RECORD_TYPE,
    PARTNER_INPUT_EXPENSE_CATEGORIES,
    RADIUS,
    SPACING,
} from "@/constants";
import { userFarmMetaService } from "@/services";
import { showErrorToast } from "@/store";
import type { IContact, ICrop, IUserFarmMeta } from "@/types";
import { extractApiErrorMessage, extractFirstFormError, getActiveContactsList, sanitizeDecimalInput, useKeyboardVisible } from "@/utils";
import { partnerMetaFormSchema, type TPartnerMetaFormValues } from "@/validations";

interface IPartnerMetaModalProps {
    visible: boolean;
    onClose: () => void;
    farmId: string;
    farmYearId: string;
    farmLandType: LAND_TYPE;
    farmAreaValue: number;
    farmAreaUnit: AREA_UNIT;
    farmCrops: ICrop[];
    contacts: IContact[];
    existingMetas: IUserFarmMeta[];
    editingMeta?: IUserFarmMeta | null;
}

interface IShareRowProps {
    bhagLabel: string;
    pctLabel: string;
    value: string;
    onChangeValue: (val: string) => void;
    onBlur?: () => void;
    errorText?: string;
    bhagOptions: ISelectOption[];
}

const ShareDualBoxRow = ({ bhagLabel, pctLabel, value, onChangeValue, onBlur, errorText, bhagOptions }: IShareRowProps) => {
    const numericVal = Number(value);
    const matchedPreset = value.trim().length > 0 ? BHAG_SHARE_PRESETS.find((preset) => Math.abs(numericVal - preset.pct) < 0.05) : undefined;
    const dropdownValue = matchedPreset ? String(matchedPreset.pct) : "CUSTOM";

    return (
        <View style={styles.twoCols}>
            <View style={styles.colBhag}>
                <AppSelect
                    label={bhagLabel}
                    value={dropdownValue}
                    options={bhagOptions}
                    onChange={(selected) => {
                        if (selected === "CUSTOM") {
                            if (matchedPreset) {
                                onChangeValue("");
                            }
                            return;
                        }
                        onChangeValue(selected);
                    }}
                    error={errorText ? " " : undefined}
                />
            </View>
            <View style={styles.colPct}>
                <AppInput
                    label={pctLabel}
                    placeholder="0"
                    keyboardType="decimal-pad"
                    value={value}
                    onBlur={onBlur}
                    onChangeText={(text) => onChangeValue(sanitizeDecimalInput(text))}
                    error={errorText}
                />
            </View>
        </View>
    );
};

const resolveDefaultLabourMode = (landType: LAND_TYPE, memberType: META_MEMBER_TYPE): "SHARED" | "EXCLUDED" | "PARTNER_FULL" =>
    landType === LAND_TYPE.SHARECROP && memberType === META_MEMBER_TYPE.LANDOWNER ? "EXCLUDED" : "PARTNER_FULL";

export const PartnerMetaModal = ({
    visible,
    onClose,
    farmId,
    farmYearId,
    farmLandType,
    farmAreaValue,
    farmAreaUnit,
    farmCrops,
    contacts,
    existingMetas,
    editingMeta = null,
}: IPartnerMetaModalProps) => {
    const { t } = useTranslation();
    const insets = useSafeAreaInsets();
    const isKeyboardOpen = useKeyboardVisible(visible);
    const queryClient = useQueryClient();
    const isEditMode = Boolean(editingMeta);

    const defaultMemberType = farmLandType === LAND_TYPE.OWN ? META_MEMBER_TYPE.PARTNER : META_MEMBER_TYPE.LANDOWNER;
    const defaultMetaType = farmLandType === LAND_TYPE.LEASED && defaultMemberType === META_MEMBER_TYPE.LANDOWNER ? META_RECORD_TYPE.LEASE : META_RECORD_TYPE.MEMBERSHIP;

    const {
        control,
        handleSubmit,
        watch,
        setValue,
        reset,
        formState: { errors },
    } = useForm<TPartnerMetaFormValues>({
        resolver: zodResolver(partnerMetaFormSchema),
        defaultValues: {
            memberType: defaultMemberType,
            metaType: defaultMetaType,
            contactId: "",
            contactName: "",
            contactPhone: "",
            areaScope: "FULL",
            allocatedAreaValue: "",
            cropIds: [],
            expenseSharePct: "",
            incomeSharePct: "",
            yearlyRent: "",
            sameExpIncShare: false,
            shareLandRent: false,
            labourShareMode: resolveDefaultLabourMode(farmLandType, defaultMemberType),
            selectedExpenseCategories: [],
        },
    });

    useEffect(() => {
        if (!visible) return;

        if (editingMeta) {
            const catShares = editingMeta.categoryExpenseShares || {};
            const hasExpenseShare = Number(editingMeta.expenseSharePct ?? 0) > 0;
            const selectedCats = hasExpenseShare ? PARTNER_INPUT_EXPENSE_CATEGORIES.filter((cat) => catShares[cat] !== 0) : [];
            const labourVal = catShares[EXPENSE_CATEGORY.LABOUR];
            const editedMember = editingMeta.memberType === META_MEMBER_TYPE.LANDOWNER || editingMeta.memberType === META_MEMBER_TYPE.TENANT ? editingMeta.memberType : META_MEMBER_TYPE.PARTNER;
            const labourMode: "SHARED" | "EXCLUDED" | "PARTNER_FULL" =
                labourVal === 100 ? "PARTNER_FULL" : labourVal === 0 ? "EXCLUDED" : hasExpenseShare ? "SHARED" : resolveDefaultLabourMode(farmLandType, editedMember);
            const isRentShared = Number(catShares[EXPENSE_CATEGORY.LAND_RENT] ?? 0) > 0;
            const hasPartialArea = Boolean(editingMeta.allocatedAreaValue && Number(editingMeta.allocatedAreaValue) > 0);

            reset({
                memberType: editedMember,
                metaType: editingMeta.metaType === META_RECORD_TYPE.LEASE ? META_RECORD_TYPE.LEASE : META_RECORD_TYPE.MEMBERSHIP,
                contactId: editingMeta.contactId || "",
                contactName: "",
                contactPhone: "",
                areaScope: hasPartialArea ? "PARTIAL" : "FULL",
                allocatedAreaValue: hasPartialArea ? String(editingMeta.allocatedAreaValue) : "",
                cropIds: Array.isArray(editingMeta.cropIds) ? editingMeta.cropIds : [],
                expenseSharePct: editingMeta.expenseSharePct ? String(editingMeta.expenseSharePct) : "",
                incomeSharePct: editingMeta.incomeSharePct ? String(editingMeta.incomeSharePct) : "",
                yearlyRent: editingMeta.leaseDetails?.yearlyRent ? String(editingMeta.leaseDetails.yearlyRent) : "",
                sameExpIncShare: false,
                shareLandRent: isRentShared,
                labourShareMode: labourMode,
                selectedExpenseCategories: selectedCats,
            });
            return;
        }

        reset({
            memberType: defaultMemberType,
            metaType: defaultMetaType,
            contactId: "",
            contactName: "",
            contactPhone: "",
            areaScope: "FULL",
            allocatedAreaValue: "",
            cropIds: [],
            expenseSharePct: "",
            incomeSharePct: "",
            yearlyRent: "",
            sameExpIncShare: false,
            shareLandRent: false,
            labourShareMode: resolveDefaultLabourMode(farmLandType, defaultMemberType),
            selectedExpenseCategories: [],
        });
    }, [defaultMemberType, defaultMetaType, editingMeta, farmLandType, reset, visible]);

    const memberType = watch("memberType");
    const selectedContactId = watch("contactId");
    const areaScope = watch("areaScope");
    const allocatedAreaVal = watch("allocatedAreaValue");
    const selectedCropIds = watch("cropIds");
    const sameExpIncShare = watch("sameExpIncShare");
    const expenseShareVal = watch("expenseSharePct");
    const incomeShareVal = watch("incomeSharePct");
    const shareLandRent = watch("shareLandRent");
    const labourShareMode = watch("labourShareMode");
    const selectedCategories = watch("selectedExpenseCategories");

    const isLeaseModeRole = memberType === META_MEMBER_TYPE.TENANT || (memberType === META_MEMBER_TYPE.LANDOWNER && farmLandType === LAND_TYPE.LEASED);
    const isSharecropLandowner = farmLandType === LAND_TYPE.SHARECROP && memberType === META_MEMBER_TYPE.LANDOWNER;

    useEffect(() => {
        setValue("metaType", isLeaseModeRole ? META_RECORD_TYPE.LEASE : META_RECORD_TYPE.MEMBERSHIP);
    }, [isLeaseModeRole, setValue]);

    useEffect(() => {
        if (!isEditMode && !isLeaseModeRole) {
            setValue("labourShareMode", farmLandType === LAND_TYPE.SHARECROP && memberType === META_MEMBER_TYPE.LANDOWNER ? "EXCLUDED" : "PARTNER_FULL");
        }
    }, [farmLandType, isEditMode, isLeaseModeRole, memberType, setValue]);

    const otherPartnersTotals = useMemo(() => {
        let expWeightedSum = 0;
        let incWeightedSum = 0;
        const safeFarmArea = farmAreaValue > 0 ? farmAreaValue : 1;

        for (const meta of existingMetas) {
            if (meta.memberType === META_MEMBER_TYPE.OWNER || meta.isSelfMeta || meta.metaType !== META_RECORD_TYPE.MEMBERSHIP) {
                continue;
            }
            if (editingMeta && meta.id === editingMeta.id) {
                continue;
            }
            const ratio = meta.allocatedAreaValue && safeFarmArea > 0 ? Math.min(1, Number(meta.allocatedAreaValue) / safeFarmArea) : 1;
            expWeightedSum += Number(meta.expenseSharePct ?? 0) * ratio;
            incWeightedSum += Number(meta.incomeSharePct ?? 0) * ratio;
        }
        return { expWeightedSum, incWeightedSum };
    }, [editingMeta, existingMetas, farmAreaValue]);

    const incNum = Number(incomeShareVal || 0);
    const effectiveExpNum = sameExpIncShare ? incNum : Number(expenseShareVal || 0);

    useEffect(() => {
        if (effectiveExpNum <= 0 && labourShareMode === "SHARED") {
            setValue("labourShareMode", isSharecropLandowner ? "EXCLUDED" : "PARTNER_FULL");
        }
    }, [effectiveExpNum, isSharecropLandowner, labourShareMode, setValue]);
    const currentRatio = areaScope === "PARTIAL" && Number(allocatedAreaVal) > 0 && farmAreaValue > 0 ? Math.min(1, Number(allocatedAreaVal) / farmAreaValue) : 1;
    const ownerExpPreview = Number((100 - otherPartnersTotals.expWeightedSum - effectiveExpNum * currentRatio).toFixed(2));
    const ownerIncPreview = Number((100 - otherPartnersTotals.incWeightedSum - incNum * currentRatio).toFixed(2));
    const isOwnerPreviewInvalid = ownerExpPreview < 0 || ownerIncPreview < 0;

    const saveMetaMutation = useMutation({
        mutationFn: async (values: TPartnerMetaFormValues) => {
            const isLease = values.memberType === META_MEMBER_TYPE.TENANT || (values.memberType === META_MEMBER_TYPE.LANDOWNER && farmLandType === LAND_TYPE.LEASED);
            const rentNum = Number(values.yearlyRent || 0);
            const finalIncPct = Number(values.incomeSharePct || 0);
            const finalExpPct = values.sameExpIncShare ? finalIncPct : Number(values.expenseSharePct || 0);
            const finalAreaValue = values.areaScope === "PARTIAL" && Number(values.allocatedAreaValue) > 0 ? Number(values.allocatedAreaValue) : null;
            const finalCropIds = values.areaScope === "PARTIAL" && !isLease ? values.cropIds : [];

            const categoryExpenseShares: Record<string, number> = {};
            if (!isLease) {
                if (finalExpPct > 0) {
                    const selectedSet = new Set(values.selectedExpenseCategories);
                    for (const cat of PARTNER_INPUT_EXPENSE_CATEGORIES) {
                        if (!selectedSet.has(cat)) {
                            categoryExpenseShares[cat] = 0;
                        }
                    }
                    if (farmLandType === LAND_TYPE.LEASED) {
                        categoryExpenseShares[EXPENSE_CATEGORY.LAND_RENT] = values.shareLandRent ? finalExpPct : 0;
                    }
                }
                if (values.labourShareMode === "EXCLUDED") {
                    categoryExpenseShares[EXPENSE_CATEGORY.LABOUR] = 0;
                } else if (values.labourShareMode === "PARTNER_FULL") {
                    categoryExpenseShares[EXPENSE_CATEGORY.LABOUR] = 100;
                }
            }

            const defaultContactType =
                values.memberType === META_MEMBER_TYPE.TENANT ? CONTACT_TYPE.TENANT : values.memberType === META_MEMBER_TYPE.LANDOWNER ? CONTACT_TYPE.LANDOWNER : CONTACT_TYPE.PARTNER;

            if (isEditMode && editingMeta) {
                return userFarmMetaService.update(editingMeta.id, {
                    memberType: values.memberType,
                    metaType: isLease ? META_RECORD_TYPE.LEASE : META_RECORD_TYPE.MEMBERSHIP,
                    ...(values.contactId ? { contactId: values.contactId } : {}),
                    allocatedAreaValue: finalAreaValue,
                    cropIds: finalCropIds,
                    expenseSharePct: isLease ? 0 : finalExpPct,
                    incomeSharePct: isLease ? 0 : finalIncPct,
                    categoryExpenseShares: isLease ? {} : categoryExpenseShares,
                    autoSyncOwnerShare: !isLease,
                    ...(isLease
                        ? {
                              leaseDetails: {
                                  yearlyRent: rentNum,
                                  installmentsCount: editingMeta.leaseDetails?.installmentsCount ?? 1,
                              },
                          }
                        : {}),
                });
            }

            return userFarmMetaService.create({
                farmId,
                farmYearId,
                memberType: values.memberType,
                metaType: isLease ? META_RECORD_TYPE.LEASE : META_RECORD_TYPE.MEMBERSHIP,
                ...(values.contactId
                    ? { contactId: values.contactId }
                    : {
                          contactName: values.contactName.trim(),
                          contactPhone: values.contactPhone.trim() || null,
                          contactType: defaultContactType,
                      }),
                allocatedAreaValue: finalAreaValue,
                cropIds: finalCropIds,
                expenseSharePct: isLease ? 0 : finalExpPct,
                incomeSharePct: isLease ? 0 : finalIncPct,
                categoryExpenseShares: isLease ? {} : categoryExpenseShares,
                autoSyncOwnerShare: !isLease,
                ...(isLease
                    ? {
                          leaseDetails: {
                              yearlyRent: rentNum,
                              installmentsCount: 1,
                          },
                      }
                    : {}),
            });
        },
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["farmMeta", farmId, farmYearId] }),
                queryClient.invalidateQueries({ queryKey: ["userFarmMetas"] }),
                queryClient.invalidateQueries({ queryKey: ["settlementCalculate"] }),
                queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
                queryClient.invalidateQueries({ queryKey: ["contacts"] }),
            ]);
            onClose();
        },
        onError: (error) => {
            showErrorToast(extractApiErrorMessage(error));
        },
    });

    const memberTypeOptions: ISelectOption[] = useMemo(() => {
        if (farmLandType === LAND_TYPE.OWN) {
            return [
                { label: t("partnerMeta.roleOptions.PARTNER_OWN"), value: META_MEMBER_TYPE.PARTNER },
                { label: t("partnerMeta.roleOptions.TENANT_OWN"), value: META_MEMBER_TYPE.TENANT },
            ];
        }
        if (farmLandType === LAND_TYPE.LEASED) {
            return [
                { label: t("partnerMeta.roleOptions.LANDOWNER_LEASED"), value: META_MEMBER_TYPE.LANDOWNER },
                { label: t("partnerMeta.roleOptions.PARTNER_LEASED"), value: META_MEMBER_TYPE.PARTNER },
            ];
        }
        return [
            { label: t("partnerMeta.roleOptions.LANDOWNER_SHARECROP"), value: META_MEMBER_TYPE.LANDOWNER },
            { label: t("partnerMeta.roleOptions.PARTNER_SHARECROP"), value: META_MEMBER_TYPE.PARTNER },
        ];
    }, [farmLandType, t]);

    const visibleContacts = useMemo(() => getActiveContactsList(contacts, editingMeta?.contactId).filter((c) => !c.isSelf), [contacts, editingMeta?.contactId]);

    const contactOptions: ISelectOption[] = [
        ...(isEditMode ? [] : [{ label: t("partnerMeta.newContactOption"), value: "", isAction: true }]),
        ...visibleContacts.map((c) => ({
            label: c.name,
            value: c.id,
            ...(c.phone ? { subtitle: c.phone } : {}),
            badge: t(`contacts.types.${c.contactType}`),
        })),
    ];

    const bhagOptions: ISelectOption[] = [
        ...BHAG_SHARE_PRESETS.map((preset) => ({
            label: t(`partnerMeta.bhagPresets.${preset.key}`),
            value: String(preset.pct),
        })),
        { label: t("partnerMeta.customPctOption"), value: "CUSTOM" },
    ];

    const labourOptions: ISelectOption[] = isSharecropLandowner
        ? [
              { label: t("partnerMeta.labourModes.EXCLUDED_SHARECROP"), value: "EXCLUDED" },
              ...(effectiveExpNum > 0 ? [{ label: t("partnerMeta.labourModes.SHARED", { pct: effectiveExpNum }), value: "SHARED" }] : []),
          ]
        : [
              { label: t("partnerMeta.labourModes.PARTNER_FULL"), value: "PARTNER_FULL" },
              ...(effectiveExpNum > 0 ? [{ label: t("partnerMeta.labourModes.SHARED", { pct: effectiveExpNum }), value: "SHARED" }] : []),
              { label: t("partnerMeta.labourModes.EXCLUDED_PARTNER"), value: "EXCLUDED" },
          ];

    const activeLabourHintKey = labourShareMode === "SHARED" ? "SHARED" : labourShareMode === "PARTNER_FULL" ? "PARTNER_FULL" : isSharecropLandowner ? "EXCLUDED_SHARECROP" : "EXCLUDED_PARTNER";

    const areaUnitLabel = t(`farms.areaUnits.${farmAreaUnit}`);
    const isAllCategoriesSelected = PARTNER_INPUT_EXPENSE_CATEGORIES.every((cat) => selectedCategories.includes(cat));

    const toggleCategory = (cat: EXPENSE_CATEGORY) => {
        const current = new Set(selectedCategories);
        if (current.has(cat)) {
            current.delete(cat);
        } else {
            current.add(cat);
        }
        setValue("selectedExpenseCategories", Array.from(current));
    };

    const toggleAllCategories = () => {
        setValue("selectedExpenseCategories", isAllCategoriesSelected ? [] : [...PARTNER_INPUT_EXPENSE_CATEGORIES]);
    };

    const toggleCrop = (cropId: string) => {
        const current = new Set(selectedCropIds);
        if (current.has(cropId)) {
            current.delete(cropId);
        } else {
            current.add(cropId);
        }
        setValue("cropIds", Array.from(current));
    };

    const handleFormSubmit = handleSubmit(
        (values) => {
            if (values.areaScope === "PARTIAL") {
                const parsedArea = Number(values.allocatedAreaValue);
                if (!parsedArea || parsedArea <= 0 || parsedArea > farmAreaValue) {
                    showErrorToast(t("partnerMeta.allocatedAreaExceeds", { total: farmAreaValue, unit: areaUnitLabel }));
                    return;
                }
            }

            const isLease = values.memberType === META_MEMBER_TYPE.TENANT || (values.memberType === META_MEMBER_TYPE.LANDOWNER && farmLandType === LAND_TYPE.LEASED);
            const finalExpPct = values.sameExpIncShare ? Number(values.incomeSharePct || 0) : Number(values.expenseSharePct || 0);
            if (!isLease && finalExpPct > 0) {
                const hasAnyCategory = values.selectedExpenseCategories.length > 0 || values.labourShareMode !== "EXCLUDED" || values.shareLandRent;
                if (!hasAnyCategory) {
                    showErrorToast(t("partnerMeta.selectExpenseCategoryAlert"));
                    return;
                }
            }
            saveMetaMutation.mutate(values);
        },
        (formErrors) => {
            const firstKey = extractFirstFormError(formErrors);
            showErrorToast(firstKey ? t(firstKey) : t("validation.required"));
        },
    );

    return (
        <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={[styles.backdrop, isKeyboardOpen && styles.backdropFullScreen]}>
                <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

                <View style={[styles.sheet, isKeyboardOpen && [styles.sheetFullScreen, { paddingTop: Math.max(insets.top, SPACING.sm) }]]}>
                    <View style={styles.sheetHeader}>
                        <Text style={styles.sheetTitle}>{isEditMode ? t("partnerMeta.editBtn") : t("partnerMeta.addBtn")}</Text>
                        <Pressable onPress={onClose} hitSlop={8}>
                            <X size={20} color={COLORS.textSecondary} />
                        </Pressable>
                    </View>

                    <ScrollView
                        style={[styles.scrollArea, isKeyboardOpen && styles.scrollAreaFull]}
                        contentContainerStyle={styles.scrollContent}
                        showsVerticalScrollIndicator={true}
                        keyboardShouldPersistTaps="handled"
                        nestedScrollEnabled
                    >
                        <Controller
                            control={control}
                            name="memberType"
                            render={({ field: { onChange, value } }) => <AppSelect label={t("partnerMeta.memberTypeLabel")} value={value} options={memberTypeOptions} onChange={onChange} />}
                        />

                        <Controller
                            control={control}
                            name="contactId"
                            render={({ field: { onChange, value } }) => <AppSelect label={t("partnerMeta.selectContactLabel")} value={value} options={contactOptions} onChange={onChange} searchable />}
                        />

                        {!selectedContactId && !isEditMode ? (
                            <>
                                <PhoneContactPicker
                                    existingContacts={contacts}
                                    onSelectExistingContact={(matched) => {
                                        setValue("contactId", matched.id, { shouldValidate: true });
                                        setValue("contactName", "");
                                        setValue("contactPhone", "");
                                    }}
                                    onPick={({ name, phone }) => {
                                        setValue("contactName", name, { shouldValidate: true });
                                        setValue("contactPhone", phone, { shouldValidate: true });
                                    }}
                                />

                                <Controller
                                    control={control}
                                    name="contactName"
                                    render={({ field: { onChange, onBlur, value } }) => (
                                        <AppInput
                                            label={t("partnerMeta.contactNameLabel")}
                                            placeholder={t("partnerMeta.contactNamePlaceholder")}
                                            value={value}
                                            onBlur={onBlur}
                                            onChangeText={onChange}
                                            error={errors.contactName?.message ? t(errors.contactName.message) : undefined}
                                        />
                                    )}
                                />

                                <Controller
                                    control={control}
                                    name="contactPhone"
                                    render={({ field: { onChange, onBlur, value } }) => (
                                        <AppInput
                                            label={t("partnerMeta.contactPhoneLabel")}
                                            placeholder={t("contacts.phonePlaceholder")}
                                            prefixText={DEFAULT_COUNTRY_CODE}
                                            keyboardType="phone-pad"
                                            maxLength={10}
                                            value={value}
                                            onBlur={onBlur}
                                            onChangeText={(text) => onChange(text.replace(/[^0-9]/g, ""))}
                                            error={errors.contactPhone?.message ? t(errors.contactPhone.message) : undefined}
                                        />
                                    )}
                                />
                            </>
                        ) : null}

                        <View style={styles.sectionBlock}>
                            <Text style={styles.fieldLabel}>{t("partnerMeta.areaScopeLabel")}</Text>
                            <View style={styles.scopeRow}>
                                <Pressable
                                    onPress={() => {
                                        setValue("areaScope", "FULL");
                                        setValue("allocatedAreaValue", "");
                                        setValue("cropIds", []);
                                    }}
                                    style={[styles.scopePill, areaScope === "FULL" && styles.scopePillActive]}
                                >
                                    <Text style={[styles.scopePillText, areaScope === "FULL" && styles.scopePillTextActive]}>
                                        {t("partnerMeta.areaFullOption", { area: farmAreaValue, unit: areaUnitLabel })}
                                    </Text>
                                </Pressable>

                                <Pressable onPress={() => setValue("areaScope", "PARTIAL")} style={[styles.scopePill, areaScope === "PARTIAL" && styles.scopePillActive]}>
                                    <Text style={[styles.scopePillText, areaScope === "PARTIAL" && styles.scopePillTextActive]}>{t("partnerMeta.areaPartialOption", { unit: areaUnitLabel })}</Text>
                                </Pressable>
                            </View>

                            {areaScope === "PARTIAL" ? (
                                <View style={styles.partialBox}>
                                    <Controller
                                        control={control}
                                        name="allocatedAreaValue"
                                        render={({ field: { onChange, onBlur, value } }) => (
                                            <AppInput
                                                label={t("partnerMeta.allocatedAreaLabel", { total: farmAreaValue, unit: areaUnitLabel })}
                                                placeholder="0"
                                                keyboardType="decimal-pad"
                                                value={value}
                                                onBlur={onBlur}
                                                onChangeText={(text) => onChange(sanitizeDecimalInput(text))}
                                                error={errors.allocatedAreaValue?.message ? t(errors.allocatedAreaValue.message) : undefined}
                                            />
                                        )}
                                    />

                                    {!isLeaseModeRole && farmCrops.length > 0 ? (
                                        <View>
                                            <Text style={styles.fieldLabel}>{t("partnerMeta.cropScopeLabel")}</Text>
                                            <Text style={styles.sectionHint}>{t("partnerMeta.cropScopeHint")}</Text>
                                            <View style={styles.categoriesGrid}>
                                                {farmCrops.map((crop) => {
                                                    const checked = selectedCropIds.includes(crop.id);
                                                    return (
                                                        <Pressable key={crop.id} onPress={() => toggleCrop(crop.id)} style={[styles.categoryChip, checked && styles.categoryChipActive]}>
                                                            <View style={[styles.miniCheck, checked && styles.miniCheckActive]}>
                                                                {checked ? <Check size={10} color={COLORS.textOnPrimary} /> : null}
                                                            </View>
                                                            <Text style={[styles.categoryChipText, checked && styles.categoryChipTextActive]}>
                                                                {crop.cropName} ({Number(crop.areaValue ?? farmAreaValue)} {t(`farms.areaUnits.${crop.areaUnit || farmAreaUnit}`)})
                                                            </Text>
                                                        </Pressable>
                                                    );
                                                })}
                                            </View>
                                        </View>
                                    ) : null}
                                </View>
                            ) : null}
                        </View>

                        {isLeaseModeRole ? (
                            <Controller
                                control={control}
                                name="yearlyRent"
                                render={({ field: { onChange, onBlur, value } }) => (
                                    <AppInput
                                        label={t("partnerMeta.yearlyRentLabel")}
                                        placeholder="0"
                                        keyboardType="numeric"
                                        value={value}
                                        onBlur={onBlur}
                                        onChangeText={(text) => onChange(sanitizeDecimalInput(text))}
                                        error={errors.yearlyRent?.message ? t(errors.yearlyRent.message) : undefined}
                                    />
                                )}
                            />
                        ) : (
                            <>
                                <Controller
                                    control={control}
                                    name="incomeSharePct"
                                    render={({ field: { onChange, onBlur, value } }) => (
                                        <ShareDualBoxRow
                                            bhagLabel={t("partnerMeta.incomeBhagLabel")}
                                            pctLabel={t("partnerMeta.incomeShareLabel")}
                                            value={value}
                                            onBlur={onBlur}
                                            onChangeValue={(next) => {
                                                onChange(next);
                                                if (sameExpIncShare) {
                                                    setValue("expenseSharePct", next);
                                                }
                                            }}
                                            bhagOptions={bhagOptions}
                                            errorText={errors.incomeSharePct?.message ? t(errors.incomeSharePct.message) : undefined}
                                        />
                                    )}
                                />

                                <Pressable
                                    onPress={() => {
                                        const nextVal = !sameExpIncShare;
                                        setValue("sameExpIncShare", nextVal);
                                        if (nextVal && incomeShareVal) {
                                            setValue("expenseSharePct", incomeShareVal);
                                        }
                                    }}
                                    style={styles.toggleRow}
                                >
                                    <View style={[styles.checkboxBox, sameExpIncShare && styles.checkboxBoxActive]}>{sameExpIncShare ? <Check size={13} color={COLORS.textOnPrimary} /> : null}</View>
                                    <Text style={styles.toggleLabel}>{t("partnerMeta.sameExpIncToggle")}</Text>
                                </Pressable>

                                {!sameExpIncShare ? (
                                    <Controller
                                        control={control}
                                        name="expenseSharePct"
                                        render={({ field: { onChange, onBlur, value } }) => (
                                            <ShareDualBoxRow
                                                bhagLabel={t("partnerMeta.expenseBhagLabel")}
                                                pctLabel={t("partnerMeta.expenseShareLabel")}
                                                value={value}
                                                onBlur={onBlur}
                                                onChangeValue={onChange}
                                                bhagOptions={bhagOptions}
                                                errorText={errors.expenseSharePct?.message ? t(errors.expenseSharePct.message) : undefined}
                                            />
                                        )}
                                    />
                                ) : null}

                                <View style={[styles.previewPill, isOwnerPreviewInvalid && styles.previewPillError]}>
                                    <Text style={[styles.previewText, isOwnerPreviewInvalid && styles.previewTextError]}>
                                        {t("partnerMeta.ownerSharePreview", {
                                            exp: ownerExpPreview,
                                            inc: ownerIncPreview,
                                        })}
                                    </Text>
                                </View>

                                {effectiveExpNum > 0 ? (
                                    <>
                                        <View style={styles.sectionBlock}>
                                            <Text style={styles.fieldLabel}>{t("partnerMeta.categoriesTitle")}</Text>
                                            <Text style={styles.sectionHint}>{t("partnerMeta.categoriesHint")}</Text>
                                            <View style={styles.categoriesGrid}>
                                                {PARTNER_INPUT_EXPENSE_CATEGORIES.map((cat) => {
                                                    const checked = selectedCategories.includes(cat);
                                                    return (
                                                        <Pressable key={cat} onPress={() => toggleCategory(cat)} style={[styles.categoryChip, checked && styles.categoryChipActive]}>
                                                            <View style={[styles.miniCheck, checked && styles.miniCheckActive]}>
                                                                {checked ? <Check size={10} color={COLORS.textOnPrimary} /> : null}
                                                            </View>
                                                            <Text style={[styles.categoryChipText, checked && styles.categoryChipTextActive]}>{t(`partnerMeta.expenseCategories.${cat}`)}</Text>
                                                        </Pressable>
                                                    );
                                                })}

                                                <Pressable onPress={toggleAllCategories} style={[styles.categoryChip, isAllCategoriesSelected && styles.categoryChipAllActive]}>
                                                    <View style={[styles.miniCheck, isAllCategoriesSelected && styles.miniCheckActive]}>
                                                        {isAllCategoriesSelected ? <Check size={10} color={COLORS.textOnPrimary} /> : null}
                                                    </View>
                                                    <Text style={[styles.categoryChipText, isAllCategoriesSelected && styles.categoryChipTextActive]}>{t("partnerMeta.allCategoriesChip")}</Text>
                                                </Pressable>
                                            </View>
                                        </View>

                                        {farmLandType === LAND_TYPE.LEASED ? (
                                            <Pressable onPress={() => setValue("shareLandRent", !shareLandRent)} style={styles.rentCheckBoxCard}>
                                                <View style={[styles.checkboxBox, shareLandRent && styles.checkboxBoxActive]}>
                                                    {shareLandRent ? <Check size={13} color={COLORS.textOnPrimary} /> : null}
                                                </View>
                                                <View style={styles.rentCheckCopy}>
                                                    <Text style={styles.toggleLabel}>{t("partnerMeta.shareLandRentLabel")}</Text>
                                                    <Text style={styles.sectionHint}>{t("partnerMeta.shareLandRentHint", { pct: effectiveExpNum })}</Text>
                                                </View>
                                            </Pressable>
                                        ) : null}
                                    </>
                                ) : null}

                                <View style={styles.sectionBlock}>
                                    <AppSelect
                                        label={t("partnerMeta.labourTitle")}
                                        value={labourShareMode}
                                        options={labourOptions}
                                        onChange={(val) => setValue("labourShareMode", val as "SHARED" | "EXCLUDED" | "PARTNER_FULL")}
                                        containerStyle={styles.labourSelectContainer}
                                    />
                                    <Text style={styles.labourHintText}>{t(`partnerMeta.labourHints.${activeLabourHintKey}`, { pct: effectiveExpNum || 0 })}</Text>
                                </View>
                            </>
                        )}
                    </ScrollView>

                    <View style={styles.sheetFooter}>
                        <AppButton title={t("common.save")} onPress={handleFormSubmit} loading={saveMetaMutation.isPending} />
                    </View>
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
        justifyContent: "center",
        padding: SPACING.md,
    },
    backdropFullScreen: {
        padding: 0,
        justifyContent: "flex-end",
    },
    sheet: {
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.lg,
        maxHeight: "90%",
        width: "100%",
        overflow: "hidden",
    },
    sheetFullScreen: {
        flex: 1,
        maxHeight: "100%",
        borderRadius: 0,
    },
    sheetHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: SPACING.lg,
        paddingVertical: SPACING.md,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.border,
    },
    sheetTitle: {
        fontSize: FONT_SIZES.lg,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    scrollArea: {
        flexShrink: 1,
    },
    scrollAreaFull: {
        flex: 1,
    },
    scrollContent: {
        padding: SPACING.lg,
        paddingBottom: SPACING.md,
    },
    sheetFooter: {
        paddingHorizontal: SPACING.lg,
        paddingVertical: SPACING.md,
        borderTopWidth: 1,
        borderTopColor: COLORS.border,
        backgroundColor: COLORS.surface,
    },
    twoCols: {
        flexDirection: "row",
        gap: SPACING.sm,
        alignItems: "flex-start",
    },
    colBhag: {
        flex: 1.3,
    },
    colPct: {
        flex: 0.9,
    },
    fieldLabel: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textPrimary,
        marginBottom: SPACING.xs,
    },
    sectionHint: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        marginBottom: SPACING.xs + 2,
    },
    scopeRow: {
        flexDirection: "row",
        gap: SPACING.sm,
    },
    scopePill: {
        flex: 1,
        borderRadius: RADIUS.md,
        borderWidth: 1,
        borderColor: COLORS.border,
        backgroundColor: COLORS.background,
        paddingVertical: SPACING.sm,
        paddingHorizontal: SPACING.sm,
        alignItems: "center",
    },
    scopePillActive: {
        borderColor: COLORS.primary,
        backgroundColor: COLORS.primaryTint,
    },
    scopePillText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "600",
        color: COLORS.textSecondary,
        textAlign: "center",
    },
    scopePillTextActive: {
        color: COLORS.primary,
        fontWeight: "700",
    },
    partialBox: {
        marginTop: SPACING.md,
        padding: SPACING.md,
        borderRadius: RADIUS.md,
        backgroundColor: COLORS.background,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    toggleRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
        backgroundColor: COLORS.background,
        borderRadius: RADIUS.md,
        borderWidth: 1,
        borderColor: COLORS.border,
        padding: SPACING.sm + 2,
        marginBottom: SPACING.md,
    },
    toggleLabel: {
        flex: 1,
        fontSize: FONT_SIZES.sm,
        fontWeight: "600",
        color: COLORS.textPrimary,
    },
    checkboxBox: {
        width: 20,
        height: 20,
        borderRadius: 6,
        borderWidth: 1.5,
        borderColor: COLORS.border,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: COLORS.surface,
    },
    checkboxBoxActive: {
        backgroundColor: COLORS.primary,
        borderColor: COLORS.primary,
    },
    previewPill: {
        backgroundColor: COLORS.primaryTint,
        borderRadius: RADIUS.md,
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.sm,
        marginBottom: SPACING.md,
    },
    previewPillError: {
        backgroundColor: "#FEE2E2",
    },
    previewText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.primary,
    },
    previewTextError: {
        color: COLORS.danger,
    },
    sectionBlock: {
        marginBottom: SPACING.md,
    },
    labourSelectContainer: {
        marginBottom: SPACING.xs,
    },
    labourHintText: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        lineHeight: 16,
    },
    categoriesGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: SPACING.xs + 2,
    },
    categoryChip: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.xs,
        borderRadius: RADIUS.md,
        borderWidth: 1,
        borderColor: COLORS.border,
        backgroundColor: COLORS.background,
        paddingHorizontal: SPACING.sm,
        paddingVertical: SPACING.xs + 1,
    },
    categoryChipActive: {
        borderColor: COLORS.primary,
        backgroundColor: COLORS.primaryTint,
    },
    categoryChipAllActive: {
        borderColor: COLORS.primary,
        backgroundColor: COLORS.accentTint,
    },
    miniCheck: {
        width: 15,
        height: 15,
        borderRadius: 4,
        borderWidth: 1,
        borderColor: COLORS.textSecondary,
        alignItems: "center",
        justifyContent: "center",
    },
    miniCheckActive: {
        backgroundColor: COLORS.primary,
        borderColor: COLORS.primary,
    },
    categoryChipText: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        fontWeight: "600",
    },
    categoryChipTextActive: {
        color: COLORS.primary,
        fontWeight: "700",
    },
    rentCheckBoxCard: {
        flexDirection: "row",
        alignItems: "flex-start",
        gap: SPACING.sm,
        backgroundColor: COLORS.accentTint,
        borderRadius: RADIUS.md,
        padding: SPACING.md,
        marginBottom: SPACING.xs,
    },
    rentCheckCopy: {
        flex: 1,
        gap: 2,
    },
});
