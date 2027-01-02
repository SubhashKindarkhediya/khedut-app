import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, MapPin } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { AppCard, AppInput, AppSelect, FormStickyFooter, type ISelectOption, PhoneContactPicker, ScreenWrapper } from "@/components/ui";
import { AREA_UNIT, COLORS, CONTACT_TYPE, DEFAULT_COUNTRY_CODE, FONT_SIZES, LAND_TYPE, META_MEMBER_TYPE, META_RECORD_TYPE, RADIUS, SPACING, TOUCH_TARGET } from "@/constants";
import { contactService, farmService, locationService, userFarmMetaService } from "@/services";
import { showErrorToast, useAppStore, useAuthStore } from "@/store";
import type { IPincodeOffice } from "@/types";
import { extractApiErrorMessage, extractFirstFormError, getActiveContactsList, sanitizeDecimalInput } from "@/utils";
import { farmFormSchema, type TFarmFormValues } from "@/validations";

const LAND_TYPES_LIST = [LAND_TYPE.OWN, LAND_TYPE.LEASED, LAND_TYPE.SHARECROP] as const;
const AREA_UNITS_LIST = [AREA_UNIT.VIGHA, AREA_UNIT.ACRE, AREA_UNIT.HECTARE, AREA_UNIT.GUNTHA] as const;

export default function FarmFormScreen() {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const user = useAuthStore((state) => state.user);
    const activeFarmYear = useAppStore((state) => state.activeFarmYear);
    const params = useLocalSearchParams<{ id?: string; defaultLandType?: LAND_TYPE }>();
    const farmId = params.id;
    const isEditMode = Boolean(farmId);
    const initialLandType = params.defaultLandType && LAND_TYPES_LIST.includes(params.defaultLandType) ? params.defaultLandType : "";

    const [pincodeStatus, setPincodeStatus] = useState<"idle" | "loading" | "found" | "error">("idle");
    const [villageSuggestions, setVillageSuggestions] = useState<IPincodeOffice[]>([]);

    const { data: existingFarm, isLoading: isLoadingFarm } = useQuery({
        queryKey: ["farm", farmId],
        queryFn: () => farmService.getById(farmId as string),
        enabled: isEditMode,
    });

    const { data: contacts = [] } = useQuery({
        queryKey: ["contacts"],
        queryFn: () => contactService.getAll(),
        enabled: !isEditMode,
    });

    const {
        control,
        handleSubmit,
        reset,
        watch,
        setValue,
        formState: { errors },
    } = useForm<TFarmFormValues>({
        resolver: zodResolver(farmFormSchema),
        defaultValues: {
            name: "",
            landType: initialLandType,
            areaValue: "",
            areaUnit: AREA_UNIT.VIGHA,
            pincode: user?.pincode || "",
            village: user?.village || "",
            taluka: user?.taluka || "",
            district: user?.district || "",
            state: user?.state || "Gujarat",
            surveyNo: "",
            khataNo: "",
            notes: "",
            landownerContactId: "",
            landownerName: "",
            landownerPhone: "",
            yearlyRent: "",
        },
    });

    useEffect(() => {
        if (existingFarm) {
            reset({
                name: existingFarm.name,
                landType: existingFarm.landType,
                areaValue: String(existingFarm.areaValue),
                areaUnit: existingFarm.areaUnit,
                pincode: existingFarm.pincode || "",
                village: existingFarm.village || "",
                taluka: existingFarm.taluka || "",
                district: existingFarm.district || "",
                state: existingFarm.state || "",
                surveyNo: existingFarm.surveyNo || "",
                khataNo: existingFarm.khataNo || "",
                notes: existingFarm.notes || "",
                landownerContactId: "",
                landownerName: "",
                landownerPhone: "",
                yearlyRent: "",
            });
        }
    }, [existingFarm, reset]);

    const landTypeValue = watch("landType");
    const pincodeValue = watch("pincode");
    const selectedVillage = watch("village");
    const landownerContactIdValue = watch("landownerContactId");

    useEffect(() => {
        if (pincodeValue?.length !== 6) {
            setPincodeStatus("idle");
            setVillageSuggestions([]);
            return;
        }
        if (isEditMode && pincodeValue === existingFarm?.pincode) {
            return;
        }

        let isCancelled = false;
        setPincodeStatus("loading");

        void locationService
            .lookupByPincode(pincodeValue)
            .then((result) => {
                if (isCancelled) {
                    return;
                }
                setValue("state", result.state || "");
                setValue("district", result.district || "");
                setValue("taluka", result.taluka || "");
                if (result.villages?.length) {
                    setVillageSuggestions(result.villages);
                    if (!selectedVillage) {
                        setValue("village", result.villages[0].name);
                    }
                }
                setPincodeStatus("found");
            })
            .catch(() => {
                if (!isCancelled) {
                    setPincodeStatus("error");
                    setVillageSuggestions([]);
                }
            });

        return () => {
            isCancelled = true;
        };
    }, [existingFarm?.pincode, isEditMode, pincodeValue, selectedVillage, setValue]);

    const saveMutation = useMutation({
        mutationFn: async (values: TFarmFormValues) => {
            const payload = {
                name: values.name.trim(),
                landType: values.landType as LAND_TYPE,
                areaValue: Number(values.areaValue),
                areaUnit: values.areaUnit,
                pincode: values.pincode.trim() || null,
                village: values.village.trim() || null,
                taluka: values.taluka.trim() || null,
                district: values.district.trim() || null,
                state: values.state.trim() || null,
                surveyNo: values.landType === LAND_TYPE.OWN ? values.surveyNo.trim() || null : null,
                khataNo: values.landType === LAND_TYPE.OWN ? values.khataNo.trim() || null : null,
                notes: values.notes.trim() || null,
            };

            if (isEditMode && farmId) {
                return farmService.update(farmId, payload);
            }

            const createdFarm = await farmService.create(payload);

            const hasLandownerInput = Boolean(values.landownerContactId || values.landownerName.trim() || Number(values.yearlyRent || 0) > 0);
            if (values.landType === LAND_TYPE.LEASED && activeFarmYear?.id && hasLandownerInput) {
                await userFarmMetaService.create({
                    farmId: createdFarm.id,
                    farmYearId: activeFarmYear.id,
                    memberType: META_MEMBER_TYPE.LANDOWNER,
                    metaType: META_RECORD_TYPE.LEASE,
                    ...(values.landownerContactId
                        ? { contactId: values.landownerContactId }
                        : {
                              contactName: values.landownerName.trim(),
                              contactPhone: values.landownerPhone.trim() || null,
                              contactType: CONTACT_TYPE.LANDOWNER,
                          }),
                    leaseDetails: {
                        yearlyRent: Number(values.yearlyRent || 0),
                        installmentsCount: 1,
                    },
                });
            }

            return createdFarm;
        },
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["farms"] }),
                queryClient.invalidateQueries({ queryKey: ["contacts"] }),
                queryClient.invalidateQueries({ queryKey: ["farmMeta"] }),
            ]);
            if (farmId) {
                await queryClient.invalidateQueries({ queryKey: ["farm", farmId] });
            }
            router.back();
        },
        onError: (error) => {
            showErrorToast(extractApiErrorMessage(error));
        },
    });

    const landTypeOptions = LAND_TYPES_LIST.map((key) => ({
        label: t(`farms.landTypes.${key}`),
        value: key,
    }));

    const areaUnitOptions = AREA_UNITS_LIST.map((key) => ({
        label: t(`farms.areaUnits.${key}`),
        value: key,
    }));

    const landownerOptions: ISelectOption[] = [
        { label: t("farms.newLandownerOption"), value: "", isAction: true },
        ...[...getActiveContactsList(contacts)]
            .filter((c) => !c.isSelf)
            .sort((a, b) => {
                const aIsOwner = a.contactType === CONTACT_TYPE.LANDOWNER ? 0 : 1;
                const bIsOwner = b.contactType === CONTACT_TYPE.LANDOWNER ? 0 : 1;
                return aIsOwner - bIsOwner || a.name.localeCompare(b.name);
            })
            .map((c) => ({
                label: c.name,
                value: c.id,
                ...(c.phone ? { subtitle: c.phone } : {}),
                badge: t(`contacts.types.${c.contactType}`),
            })),
    ];

    const isFormReady = !(isEditMode && isLoadingFarm);

    return (
        <ScreenWrapper
            scrollable
            contentContainerStyle={styles.container}
            footer={
                isFormReady ? (
                    <FormStickyFooter
                        isEditMode={isEditMode}
                        onCancel={() => router.back()}
                        onSave={handleSubmit(
                            (values) => saveMutation.mutate(values),
                            (formErrors) => {
                                const firstKey = extractFirstFormError(formErrors);
                                showErrorToast(firstKey ? t(firstKey) : t("validation.farmNameRequired"));
                            },
                        )}
                        loading={saveMutation.isPending}
                    />
                ) : undefined
            }
        >
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
                    <ArrowLeft size={22} color={COLORS.textPrimary} />
                </Pressable>
                <Text style={styles.title}>{isEditMode ? t("farms.editTitle") : t("farms.addTitle")}</Text>
            </View>

            {isEditMode && isLoadingFarm ? (
                <View style={styles.centerLoader}>
                    <ActivityIndicator size="large" color={COLORS.primary} />
                </View>
            ) : (
                <>
                    <AppCard style={styles.card}>
                        <Controller
                            control={control}
                            name="name"
                            render={({ field: { onChange, onBlur, value } }) => (
                                <AppInput
                                    label={t("farms.nameLabel")}
                                    placeholder={t("farms.namePlaceholder")}
                                    value={value}
                                    onBlur={onBlur}
                                    onChangeText={onChange}
                                    error={errors.name?.message ? t(errors.name.message) : undefined}
                                />
                            )}
                        />

                        <Controller
                            control={control}
                            name="landType"
                            render={({ field: { onChange, value } }) => (
                                <AppSelect
                                    label={t("farms.landTypeLabel")}
                                    placeholder={t("common.selectPlaceholder")}
                                    value={value}
                                    options={landTypeOptions}
                                    onChange={onChange}
                                    error={errors.landType?.message ? t(errors.landType.message) : undefined}
                                />
                            )}
                        />

                        <View style={styles.twoCols}>
                            <View style={styles.col}>
                                <Controller
                                    control={control}
                                    name="areaValue"
                                    render={({ field: { onChange, onBlur, value } }) => (
                                        <AppInput
                                            label={t("farms.areaValueLabel")}
                                            placeholder={t("farms.areaValuePlaceholder")}
                                            keyboardType="decimal-pad"
                                            value={value}
                                            onBlur={onBlur}
                                            onChangeText={(text) => onChange(sanitizeDecimalInput(text))}
                                            error={errors.areaValue?.message ? t(errors.areaValue.message) : undefined}
                                        />
                                    )}
                                />
                            </View>
                            <View style={styles.col}>
                                <Controller
                                    control={control}
                                    name="areaUnit"
                                    render={({ field: { onChange, value } }) => <AppSelect label={t("farms.areaUnitLabel")} value={value} options={areaUnitOptions} onChange={onChange} />}
                                />
                            </View>
                        </View>

                        {landTypeValue === LAND_TYPE.OWN ? (
                            <View style={styles.twoCols}>
                                <View style={styles.col}>
                                    <Controller
                                        control={control}
                                        name="surveyNo"
                                        render={({ field: { onChange, onBlur, value } }) => (
                                            <AppInput label={t("farms.surveyNoLabel")} placeholder={t("farms.surveyNoPlaceholder")} value={value} onBlur={onBlur} onChangeText={onChange} />
                                        )}
                                    />
                                </View>
                                <View style={styles.col}>
                                    <Controller
                                        control={control}
                                        name="khataNo"
                                        render={({ field: { onChange, onBlur, value } }) => (
                                            <AppInput label={t("farms.khataNoLabel")} placeholder={t("farms.khataNoPlaceholder")} value={value} onBlur={onBlur} onChangeText={onChange} />
                                        )}
                                    />
                                </View>
                            </View>
                        ) : null}
                    </AppCard>

                    {!isEditMode && landTypeValue === LAND_TYPE.LEASED && activeFarmYear?.id ? (
                        <AppCard style={styles.card}>
                            <Text style={styles.sectionTitle}>{t("farms.leaseSectionTitle")}</Text>
                            <Text style={styles.leaseHint}>{t("farms.leaseSectionHint", { year: activeFarmYear.label })}</Text>

                            <Controller
                                control={control}
                                name="landownerContactId"
                                render={({ field: { onChange, value } }) => (
                                    <AppSelect label={t("farms.landownerSelectLabel")} value={value} options={landownerOptions} onChange={onChange} searchable />
                                )}
                            />

                            {!landownerContactIdValue ? (
                                <>
                                    <PhoneContactPicker
                                        existingContacts={contacts}
                                        onSelectExistingContact={(matched) => {
                                            setValue("landownerContactId", matched.id, { shouldValidate: true });
                                            setValue("landownerName", "");
                                            setValue("landownerPhone", "");
                                        }}
                                        onPick={({ name, phone }) => {
                                            setValue("landownerName", name, { shouldValidate: true });
                                            setValue("landownerPhone", phone, { shouldValidate: true });
                                        }}
                                    />

                                    <Controller
                                        control={control}
                                        name="landownerName"
                                        render={({ field: { onChange, onBlur, value } }) => (
                                            <AppInput
                                                label={t("farms.landownerNameLabel")}
                                                placeholder={t("partnerMeta.contactNamePlaceholder")}
                                                value={value}
                                                onBlur={onBlur}
                                                onChangeText={onChange}
                                                error={errors.landownerName?.message ? t(errors.landownerName.message) : undefined}
                                            />
                                        )}
                                    />

                                    <Controller
                                        control={control}
                                        name="landownerPhone"
                                        render={({ field: { onChange, onBlur, value } }) => (
                                            <AppInput
                                                label={t("farms.landownerPhoneLabel")}
                                                placeholder={t("contacts.phonePlaceholder")}
                                                prefixText={DEFAULT_COUNTRY_CODE}
                                                keyboardType="phone-pad"
                                                maxLength={10}
                                                value={value}
                                                onBlur={onBlur}
                                                onChangeText={(text) => onChange(text.replace(/[^0-9]/g, ""))}
                                                error={errors.landownerPhone?.message ? t(errors.landownerPhone.message) : undefined}
                                            />
                                        )}
                                    />
                                </>
                            ) : null}

                            <Controller
                                control={control}
                                name="yearlyRent"
                                render={({ field: { onChange, onBlur, value } }) => (
                                    <AppInput
                                        label={t("farms.yearlyRentLabel")}
                                        placeholder="0"
                                        keyboardType="numeric"
                                        value={value}
                                        onBlur={onBlur}
                                        onChangeText={(text) => onChange(sanitizeDecimalInput(text))}
                                        error={errors.yearlyRent?.message ? t(errors.yearlyRent.message) : undefined}
                                    />
                                )}
                            />
                        </AppCard>
                    ) : null}

                    <AppCard style={styles.card}>
                        <Text style={styles.sectionTitle}>{t("farms.locationSection")}</Text>

                        <Controller
                            control={control}
                            name="pincode"
                            render={({ field: { onChange, onBlur, value } }) => (
                                <AppInput
                                    label={t("profileSetup.pincodeLabel")}
                                    placeholder={t("profileSetup.pincodePlaceholder")}
                                    keyboardType="number-pad"
                                    maxLength={6}
                                    value={value}
                                    onBlur={onBlur}
                                    onChangeText={(text) => onChange(text.replace(/[^0-9]/g, ""))}
                                    error={errors.pincode?.message ? t(errors.pincode.message) : undefined}
                                />
                            )}
                        />

                        {pincodeStatus === "loading" ? (
                            <View style={styles.pincodeFeedback}>
                                <ActivityIndicator size="small" color={COLORS.primary} />
                                <Text style={styles.pincodeText}>{t("common.loading")}</Text>
                            </View>
                        ) : null}

                        {pincodeStatus === "found" ? (
                            <View style={styles.pincodeFeedback}>
                                <MapPin size={14} color={COLORS.success} />
                                <Text style={[styles.pincodeText, styles.pincodeSuccess]}>{t("profileSetup.pincodeLookupSuccess")}</Text>
                            </View>
                        ) : null}

                        {villageSuggestions.length > 0 ? (
                            <View style={styles.chipsRow}>
                                {villageSuggestions.map((office) => {
                                    const isSelected = selectedVillage?.trim().toLowerCase() === office.name.trim().toLowerCase();
                                    return (
                                        <Pressable
                                            key={`${office.name}-${office.type || "office"}`}
                                            onPress={() => setValue("village", office.name)}
                                            style={[styles.chip, isSelected && styles.chipSelected]}
                                        >
                                            <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>{office.name}</Text>
                                        </Pressable>
                                    );
                                })}
                            </View>
                        ) : null}

                        <Controller
                            control={control}
                            name="village"
                            render={({ field: { onChange, onBlur, value } }) => (
                                <AppInput label={t("profileSetup.villageLabel")} placeholder={t("profileSetup.villagePlaceholder")} value={value} onBlur={onBlur} onChangeText={onChange} />
                            )}
                        />

                        <View style={styles.twoCols}>
                            <View style={styles.col}>
                                <Controller
                                    control={control}
                                    name="taluka"
                                    render={({ field: { onChange, onBlur, value } }) => (
                                        <AppInput label={t("profileSetup.talukaLabel")} placeholder={t("profileSetup.talukaPlaceholder")} value={value} onBlur={onBlur} onChangeText={onChange} />
                                    )}
                                />
                            </View>
                            <View style={styles.col}>
                                <Controller
                                    control={control}
                                    name="district"
                                    render={({ field: { onChange, onBlur, value } }) => (
                                        <AppInput label={t("profileSetup.districtLabel")} placeholder={t("profileSetup.districtPlaceholder")} value={value} onBlur={onBlur} onChangeText={onChange} />
                                    )}
                                />
                            </View>
                        </View>

                        <Controller
                            control={control}
                            name="notes"
                            render={({ field: { onChange, onBlur, value } }) => (
                                <AppInput label={t("farms.notesLabel")} placeholder={t("farms.notesPlaceholder")} value={value} onBlur={onBlur} onChangeText={onChange} multiline numberOfLines={2} />
                            )}
                        />
                    </AppCard>
                </>
            )}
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
        paddingTop: SPACING.md,
        paddingBottom: SPACING.sm + 2,
        gap: SPACING.sm,
        marginBottom: SPACING.md,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.border,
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
    centerLoader: {
        paddingVertical: SPACING.xxl,
        alignItems: "center",
    },
    card: {
        marginBottom: SPACING.lg,
    },
    sectionTitle: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.textPrimary,
        marginBottom: SPACING.md,
    },
    leaseHint: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        marginTop: -SPACING.sm,
        marginBottom: SPACING.md,
    },
    twoCols: {
        flexDirection: "row",
        gap: SPACING.md,
    },
    col: {
        flex: 1,
    },
    pincodeFeedback: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.xs,
        marginBottom: SPACING.md,
        marginTop: -SPACING.xs,
    },
    pincodeText: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
    },
    pincodeSuccess: {
        color: COLORS.success,
        fontWeight: "600",
    },
    chipsRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: SPACING.xs,
        marginBottom: SPACING.md,
    },
    chip: {
        backgroundColor: COLORS.primaryTint,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.xs,
        borderWidth: 1,
        borderColor: COLORS.primary,
    },
    chipSelected: {
        backgroundColor: COLORS.primary,
    },
    chipText: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.primary,
        fontWeight: "600",
    },
    chipTextSelected: {
        color: COLORS.textOnPrimary,
    },
});
