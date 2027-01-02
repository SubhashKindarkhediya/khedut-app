import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, Check, Trash2 } from "lucide-react-native";
import { type ComponentRef, useCallback, useEffect, useMemo, useRef } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, Pressable, type ScrollView, StyleSheet, Text, View } from "react-native";
import { AppCard, AppDatePicker, AppInput, AppSelect, FormStickyFooter, ScreenWrapper, ViewingOldYearBanner } from "@/components/ui";
import { AREA_UNIT, COLORS, CROP_STATUS, CROP_TYPE, FONT_SIZES, RADIUS, SEASON_TYPE, SPACING, TOUCH_TARGET } from "@/constants";
import { cropService, farmService } from "@/services";
import { showErrorToast, useAppStore } from "@/store";
import { extractApiErrorMessage, extractFirstFormError, getOpenFarmsForYear, getTodayIsoDate, sanitizeDecimalInput } from "@/utils";
import { cropFormSchema, type TCropFormValues } from "@/validations";

const SEASONS_LIST = [SEASON_TYPE.KHARIF, SEASON_TYPE.RABI, SEASON_TYPE.SUMMER, SEASON_TYPE.YEARLONG] as const;
const QUICK_CROPS_LIST = [
    CROP_TYPE.GROUNDNUT,
    CROP_TYPE.COTTON,
    CROP_TYPE.WHEAT,
    CROP_TYPE.CUMIN,
    CROP_TYPE.CASTOR,
    CROP_TYPE.SESAME,
    CROP_TYPE.TUVER,
    CROP_TYPE.GRAM,
    CROP_TYPE.ONION,
    CROP_TYPE.BAJRA,
    CROP_TYPE.SOYBEAN,
    CROP_TYPE.SUGARCANE,
    CROP_TYPE.MANGO,
    CROP_TYPE.FODDER,
] as const;
const AREA_UNITS_LIST = [AREA_UNIT.VIGHA, AREA_UNIT.ACRE, AREA_UNIT.HECTARE, AREA_UNIT.GUNTHA] as const;
const CROP_STATUS_LIST = [CROP_STATUS.ACTIVE, CROP_STATUS.HARVESTED, CROP_STATUS.CLOSED] as const;

export default function CropFormScreen() {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const activeFarmYear = useAppStore((state) => state.activeFarmYear);
    const params = useLocalSearchParams<{ id?: string; defaultFarmId?: string; defaultSeasonType?: SEASON_TYPE; focusSection?: string }>();
    const cropId = params.id;
    const isEditMode = Boolean(cropId);
    const isStatusFocused = isEditMode && params.focusSection === "status";

    const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
    const datesCardYRef = useRef<number | null>(null);
    const statusBlockYRef = useRef<number | null>(null);
    const hasAutoScrolledRef = useRef(false);

    const tryScrollToStatus = useCallback(() => {
        if (!isStatusFocused || hasAutoScrolledRef.current) {
            return;
        }
        if (datesCardYRef.current === null || statusBlockYRef.current === null) {
            return;
        }
        hasAutoScrolledRef.current = true;
        const targetY = Math.max(0, datesCardYRef.current + statusBlockYRef.current - 16);
        setTimeout(() => {
            scrollRef.current?.scrollTo({ y: targetY, animated: true });
        }, 160);
    }, [isStatusFocused]);

    const initialSeason = params.defaultSeasonType && SEASONS_LIST.includes(params.defaultSeasonType) ? params.defaultSeasonType : null;

    const { data: farms = [], isLoading: isLoadingFarms } = useQuery({
        queryKey: ["farms"],
        queryFn: () => farmService.getAll(),
    });

    const { data: yearCrops = [] } = useQuery({
        queryKey: ["crops", activeFarmYear?.id],
        queryFn: () => cropService.getAll({ farmYearId: activeFarmYear?.id }),
        enabled: Boolean(activeFarmYear?.id),
    });

    const { data: existingCrop, isLoading: isLoadingCrop } = useQuery({
        queryKey: ["crop", cropId],
        queryFn: () => cropService.getById(cropId as string),
        enabled: isEditMode,
    });

    const matchedDefaultFarm = useMemo(() => farms.find((f) => f.id === params.defaultFarmId), [farms, params.defaultFarmId]);

    const {
        control,
        handleSubmit,
        reset,
        watch,
        setValue,
        formState: { errors },
    } = useForm<TCropFormValues>({
        resolver: zodResolver(cropFormSchema),
        defaultValues: {
            farmId: params.defaultFarmId || "",
            seasons: initialSeason ? [initialSeason] : [],
            cropCode: CROP_TYPE.OTHER,
            cropName: "",
            variety: "",
            areaValue: matchedDefaultFarm ? String(matchedDefaultFarm.areaValue) : "",
            areaUnit: matchedDefaultFarm?.areaUnit || AREA_UNIT.VIGHA,
            sowingDate: "",
            harvestDate: "",
            status: CROP_STATUS.ACTIVE,
            isIntercrop: false,
            parentCropId: "",
            notes: "",
        },
    });

    useEffect(() => {
        if (existingCrop) {
            const loadedSeasons = existingCrop.seasons && existingCrop.seasons.length > 0 ? existingCrop.seasons : existingCrop.seasonType ? [existingCrop.seasonType] : [];
            reset({
                farmId: existingCrop.farmId,
                seasons: loadedSeasons,
                cropCode: existingCrop.cropCode || CROP_TYPE.OTHER,
                cropName: existingCrop.cropName,
                variety: existingCrop.variety || "",
                areaValue: existingCrop.areaValue !== null && existingCrop.areaValue !== undefined ? String(existingCrop.areaValue) : "",
                areaUnit: existingCrop.areaUnit || AREA_UNIT.VIGHA,
                sowingDate: existingCrop.sowingDate ? String(existingCrop.sowingDate).slice(0, 10) : "",
                harvestDate: existingCrop.harvestDate ? String(existingCrop.harvestDate).slice(0, 10) : "",
                status: existingCrop.status || CROP_STATUS.ACTIVE,
                isIntercrop: Boolean(existingCrop.isIntercrop),
                parentCropId: existingCrop.parentCropId || "",
                notes: existingCrop.notes || "",
            });
        }
    }, [existingCrop, reset]);

    const selectedFarmId = watch("farmId");
    const selectedSeasons = watch("seasons");
    const currentCropName = watch("cropName");
    const currentAreaValue = watch("areaValue");
    const currentStatus = watch("status");
    const currentHarvestDate = watch("harvestDate");
    const isIntercrop = watch("isIntercrop");

    useEffect(() => {
        if (isEditMode || !selectedFarmId) {
            return;
        }
        const farm = farms.find((f) => f.id === selectedFarmId);
        if (farm && !currentAreaValue) {
            setValue("areaValue", String(farm.areaValue));
            setValue("areaUnit", farm.areaUnit);
        }
    }, [currentAreaValue, farms, isEditMode, selectedFarmId, setValue]);

    const quickCropChips = useMemo(() => {
        const presetItems: Array<{ key: string; code: CROP_TYPE; label: string }> = QUICK_CROPS_LIST.map((code) => ({
            key: code,
            code,
            label: t(`crops.types.${code}`),
        }));
        const seenLower = new Set(presetItems.map((item) => item.label.trim().toLowerCase()));

        for (const crop of yearCrops) {
            const cleanName = crop.cropName.trim();
            const lower = cleanName.toLowerCase();
            if (cleanName && !seenLower.has(lower)) {
                seenLower.add(lower);
                presetItems.push({
                    key: `custom-${lower}`,
                    code: crop.cropCode || CROP_TYPE.OTHER,
                    label: cleanName,
                });
            }
        }
        return presetItems;
    }, [t, yearCrops]);

    const syncCropCodeFromName = (nameText: string): CROP_TYPE => {
        const normalized = nameText.trim().toLowerCase();
        const matched = QUICK_CROPS_LIST.find((code) => t(`crops.types.${code}`).trim().toLowerCase() === normalized);
        return matched ?? CROP_TYPE.OTHER;
    };

    const toggleSeason = (seasonKey: SEASON_TYPE) => {
        const current = new Set(selectedSeasons);
        if (current.has(seasonKey)) {
            current.delete(seasonKey);
        } else {
            current.add(seasonKey);
        }
        setValue("seasons", Array.from(current), { shouldValidate: true });
    };

    const parentCropOptions = useMemo(() => {
        const sameFarmCrops = yearCrops.filter((c) => c.farmId === selectedFarmId && c.id !== cropId);
        return [
            { label: t("crops.noneParentCrop"), value: "" },
            ...sameFarmCrops.map((c) => ({
                label: c.areaValue ? `${c.cropName} (${Number(c.areaValue)} ${t(`farms.areaUnits.${c.areaUnit}`)})` : c.cropName,
                value: c.id,
            })),
        ];
    }, [cropId, selectedFarmId, t, yearCrops]);

    const saveMutation = useMutation({
        mutationFn: async (values: TCropFormValues) => {
            const targetFarmYearId = existingCrop?.farmYearId || activeFarmYear?.id;
            if (!targetFarmYearId) {
                throw new Error(t("crops.needYearFirst"));
            }

            const cleanSeasons = values.seasons as SEASON_TYPE[];
            const resolvedCode = (values.cropCode as CROP_TYPE) || syncCropCodeFromName(values.cropName);

            const payload = {
                farmId: values.farmId,
                farmYearId: targetFarmYearId,
                seasonType: cleanSeasons[0],
                seasons: cleanSeasons,
                cropCode: resolvedCode,
                cropName: values.cropName.trim(),
                variety: values.variety.trim() || null,
                areaValue: values.areaValue ? Number(values.areaValue) : null,
                areaUnit: values.areaUnit,
                sowingDate: values.sowingDate.trim() || null,
                harvestDate: values.harvestDate.trim() || null,
                status: values.status,
                isIntercrop: values.isIntercrop,
                parentCropId: values.isIntercrop ? values.parentCropId.trim() || null : null,
                notes: values.notes.trim() || null,
            };

            if (isEditMode && cropId) {
                return cropService.update(cropId, payload);
            }
            return cropService.create(payload);
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ["crops"] });
            if (cropId) {
                await queryClient.invalidateQueries({ queryKey: ["crop", cropId] });
            }
            router.back();
        },
        onError: (error) => {
            showErrorToast(extractApiErrorMessage(error));
        },
    });

    const deleteMutation = useMutation({
        mutationFn: () => cropService.remove(cropId as string),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ["crops"] });
            router.back();
        },
        onError: (error) => {
            showErrorToast(extractApiErrorMessage(error));
        },
    });

    const confirmDelete = () => {
        Alert.alert(t("actions.delete"), t("crops.deleteConfirm", { name: existingCrop?.cropName || "" }), [
            { text: t("common.no"), style: "cancel" },
            { text: t("common.yes"), style: "destructive", onPress: () => deleteMutation.mutate() },
        ]);
    };

    const selectableFarms = useMemo(
        () => getOpenFarmsForYear(farms, existingCrop?.farmYearId || activeFarmYear?.id, existingCrop?.farmId),
        [farms, existingCrop?.farmYearId, activeFarmYear?.id, existingCrop?.farmId],
    );

    const farmOptions = selectableFarms.map((f) => ({
        label: `${f.name} (${Number(f.areaValue)} ${t(`farms.areaUnits.${f.areaUnit}`)})`,
        value: f.id,
    }));

    const areaUnitOptions = AREA_UNITS_LIST.map((unit) => ({
        label: t(`farms.areaUnits.${unit}`),
        value: unit,
    }));

    const isLoadingInitial = isLoadingFarms || (isEditMode && isLoadingCrop);
    const isFormReady = !isLoadingInitial && (isEditMode || (Boolean(activeFarmYear) && farms.length > 0));

    return (
        <ScreenWrapper
            scrollable
            scrollRef={scrollRef}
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
                                showErrorToast(firstKey ? t(firstKey) : t("validation.cropNameRequired"));
                            },
                        )}
                        loading={saveMutation.isPending || deleteMutation.isPending}
                    />
                ) : undefined
            }
        >
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
                    <ArrowLeft size={22} color={COLORS.textPrimary} />
                </Pressable>
                <Text style={styles.title}>{isEditMode ? t("crops.editTitle") : t("crops.addTitle")}</Text>
                {isEditMode ? (
                    <Pressable onPress={confirmDelete} hitSlop={8} style={styles.deleteBtn}>
                        <Trash2 size={20} color={COLORS.danger} />
                    </Pressable>
                ) : null}
            </View>

            {!isEditMode ? <ViewingOldYearBanner /> : null}

            {isLoadingInitial ? (
                <View style={styles.centerLoader}>
                    <ActivityIndicator size="large" color={COLORS.primary} />
                </View>
            ) : !activeFarmYear && !isEditMode ? (
                <AppCard>
                    <Text style={styles.guardText}>{t("crops.needYearFirst")}</Text>
                </AppCard>
            ) : farms.length === 0 && !isEditMode ? (
                <AppCard>
                    <Text style={styles.guardText}>{t("crops.needFarmFirst")}</Text>
                </AppCard>
            ) : (
                <>
                    <AppCard style={styles.card}>
                        <Text style={styles.sectionTitle}>{t("crops.whereSection")}</Text>

                        <Controller
                            control={control}
                            name="farmId"
                            render={({ field: { onChange, value } }) => (
                                <AppSelect
                                    label={t("crops.farmLabel")}
                                    placeholder={t("common.selectPlaceholder")}
                                    value={value}
                                    options={farmOptions}
                                    onChange={(farmVal) => {
                                        onChange(farmVal);
                                        const pickedFarm = farms.find((f) => f.id === farmVal);
                                        if (pickedFarm && !isEditMode) {
                                            setValue("areaValue", String(pickedFarm.areaValue));
                                            setValue("areaUnit", pickedFarm.areaUnit);
                                        }
                                        setValue("parentCropId", "");
                                    }}
                                    error={errors.farmId?.message ? t(errors.farmId.message) : undefined}
                                />
                            )}
                        />

                        <Text style={styles.fieldLabel}>{t("crops.seasonLabel")}</Text>
                        <View style={styles.seasonGrid}>
                            {SEASONS_LIST.map((seasonKey) => {
                                const isSelected = selectedSeasons.includes(seasonKey);
                                return (
                                    <Pressable key={seasonKey} onPress={() => toggleSeason(seasonKey)} style={[styles.seasonBtn, isSelected && styles.seasonBtnSelected]}>
                                        <Text style={[styles.seasonBtnText, isSelected && styles.seasonBtnTextSelected]}>{t(`crops.seasons.${seasonKey}`)}</Text>
                                        {isSelected ? <Check size={15} color={COLORS.textOnPrimary} /> : null}
                                    </Pressable>
                                );
                            })}
                        </View>
                        {errors.seasons?.message ? <Text style={styles.errorText}>{t(errors.seasons.message)}</Text> : null}
                    </AppCard>

                    <AppCard style={styles.card}>
                        <Text style={styles.sectionTitle}>{t("crops.cropSection")}</Text>

                        <Text style={styles.fieldLabel}>{t("crops.quickPickLabel")}</Text>
                        <View style={styles.quickChipsWrap}>
                            {quickCropChips.map((item) => {
                                const isSelected = currentCropName.trim().toLowerCase() === item.label.trim().toLowerCase();
                                return (
                                    <Pressable
                                        key={item.key}
                                        onPress={() => {
                                            setValue("cropName", item.label, { shouldValidate: true });
                                            setValue("cropCode", item.code);
                                        }}
                                        style={[styles.cropChip, isSelected && styles.cropChipSelected]}
                                    >
                                        <Text style={[styles.cropChipText, isSelected && styles.cropChipTextSelected]}>{item.label}</Text>
                                    </Pressable>
                                );
                            })}
                        </View>

                        <Controller
                            control={control}
                            name="cropName"
                            render={({ field: { onChange, onBlur, value } }) => (
                                <AppInput
                                    label={t("crops.cropNameLabel")}
                                    placeholder={t("crops.cropNamePlaceholder")}
                                    value={value}
                                    onBlur={onBlur}
                                    onChangeText={(text) => {
                                        onChange(text);
                                        setValue("cropCode", syncCropCodeFromName(text));
                                    }}
                                    error={errors.cropName?.message ? t(errors.cropName.message) : undefined}
                                />
                            )}
                        />

                        <Controller
                            control={control}
                            name="variety"
                            render={({ field: { onChange, onBlur, value } }) => (
                                <AppInput label={t("crops.varietyLabel")} placeholder={t("crops.varietyPlaceholder")} value={value} onBlur={onBlur} onChangeText={onChange} />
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
                        <Text style={styles.hintText}>{t("crops.areaHint")}</Text>

                        <Pressable
                            onPress={() => {
                                const nextVal = !isIntercrop;
                                setValue("isIntercrop", nextVal);
                                if (!nextVal) {
                                    setValue("parentCropId", "");
                                }
                            }}
                            style={styles.intercropToggleRow}
                        >
                            <View style={[styles.checkboxBox, isIntercrop && styles.checkboxBoxActive]}>{isIntercrop ? <Check size={13} color={COLORS.textOnPrimary} /> : null}</View>
                            <Text style={styles.intercropToggleText}>{t("crops.isIntercropLabel")}</Text>
                        </Pressable>

                        {isIntercrop && parentCropOptions.length > 1 ? (
                            <Controller
                                control={control}
                                name="parentCropId"
                                render={({ field: { onChange, value } }) => (
                                    <AppSelect label={t("crops.parentCropLabel")} value={value} options={parentCropOptions} onChange={onChange} containerStyle={styles.parentSelect} />
                                )}
                            />
                        ) : null}
                    </AppCard>

                    <View
                        onLayout={(event) => {
                            datesCardYRef.current = event.nativeEvent.layout.y;
                            tryScrollToStatus();
                        }}
                    >
                        <AppCard style={styles.card}>
                            <Text style={styles.sectionTitle}>{t("crops.datesSection")}</Text>

                            {isEditMode ? (
                                <View
                                    onLayout={(event) => {
                                        statusBlockYRef.current = event.nativeEvent.layout.y;
                                        tryScrollToStatus();
                                    }}
                                    style={[styles.statusBlock, isStatusFocused && styles.statusBlockHighlighted]}
                                >
                                    <Text style={[styles.fieldLabel, isStatusFocused && styles.statusLabelHighlighted]}>{t("crops.statusLabel")}</Text>
                                    <View style={styles.statusRow}>
                                        {CROP_STATUS_LIST.map((statusKey) => {
                                            const isSelected = currentStatus === statusKey;
                                            return (
                                                <Pressable
                                                    key={statusKey}
                                                    onPress={() => {
                                                        setValue("status", statusKey);
                                                        if (statusKey === CROP_STATUS.HARVESTED && !currentHarvestDate) {
                                                            setValue("harvestDate", getTodayIsoDate());
                                                        }
                                                    }}
                                                    style={[styles.statusPill, isSelected && styles.statusPillSelected]}
                                                >
                                                    <Text style={[styles.statusPillText, isSelected && styles.statusPillTextSelected]}>{t(`crops.statuses.${statusKey}`)}</Text>
                                                </Pressable>
                                            );
                                        })}
                                    </View>
                                    {isStatusFocused ? <Text style={styles.statusFocusHint}>{t("crops.statusUpdateHighlightHint")}</Text> : null}
                                </View>
                            ) : null}

                            <Controller
                                control={control}
                                name="sowingDate"
                                render={({ field: { onChange, onBlur, value } }) => (
                                    <AppDatePicker
                                        label={t("crops.sowingDateLabel")}
                                        placeholder={t("crops.datePlaceholder")}
                                        value={value}
                                        onBlur={onBlur}
                                        onChange={onChange}
                                        error={errors.sowingDate?.message ? t(errors.sowingDate.message) : undefined}
                                    />
                                )}
                            />

                            {isEditMode || currentStatus !== CROP_STATUS.ACTIVE ? (
                                <Controller
                                    control={control}
                                    name="harvestDate"
                                    render={({ field: { onChange, onBlur, value } }) => (
                                        <AppDatePicker
                                            label={t("crops.harvestDateLabel")}
                                            placeholder={t("crops.datePlaceholder")}
                                            value={value}
                                            onBlur={onBlur}
                                            onChange={onChange}
                                            error={errors.harvestDate?.message ? t(errors.harvestDate.message) : undefined}
                                        />
                                    )}
                                />
                            ) : null}

                            <Controller
                                control={control}
                                name="notes"
                                render={({ field: { onChange, onBlur, value } }) => (
                                    <AppInput
                                        label={t("crops.notesLabel")}
                                        placeholder={t("crops.notesPlaceholder")}
                                        value={value}
                                        onBlur={onBlur}
                                        onChangeText={onChange}
                                        multiline
                                        numberOfLines={2}
                                    />
                                )}
                            />
                        </AppCard>
                    </View>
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
    deleteBtn: {
        padding: SPACING.xs,
    },
    centerLoader: {
        paddingVertical: SPACING.xxl,
        alignItems: "center",
    },
    guardText: {
        fontSize: FONT_SIZES.md,
        color: COLORS.textSecondary,
        textAlign: "center",
        paddingVertical: SPACING.md,
    },
    card: {
        marginBottom: SPACING.lg,
    },
    sectionTitle: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
        color: COLORS.primary,
        marginBottom: SPACING.md,
    },
    fieldLabel: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "600",
        color: COLORS.textPrimary,
        marginBottom: SPACING.xs + 2,
    },
    seasonGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: SPACING.sm,
    },
    seasonBtn: {
        width: "48%",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        backgroundColor: COLORS.background,
        borderWidth: 1.5,
        borderColor: COLORS.border,
        borderRadius: RADIUS.md,
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.md - 2,
    },
    seasonBtnSelected: {
        backgroundColor: COLORS.primary,
        borderColor: COLORS.primary,
    },
    seasonBtnText: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textPrimary,
        flexShrink: 1,
    },
    seasonBtnTextSelected: {
        color: COLORS.textOnPrimary,
    },
    errorText: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.danger,
        marginTop: SPACING.xs,
        fontWeight: "500",
    },
    quickChipsWrap: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: SPACING.xs + 2,
        marginBottom: SPACING.md,
    },
    cropChip: {
        backgroundColor: COLORS.surfaceMuted,
        borderRadius: RADIUS.pill,
        borderWidth: 1,
        borderColor: COLORS.border,
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.xs + 2,
    },
    cropChipSelected: {
        backgroundColor: COLORS.primaryTint,
        borderColor: COLORS.primary,
    },
    cropChipText: {
        fontSize: FONT_SIZES.xs + 1,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    cropChipTextSelected: {
        color: COLORS.primary,
        fontWeight: "700",
    },
    twoCols: {
        flexDirection: "row",
        gap: SPACING.md,
    },
    col: {
        flex: 1,
    },
    hintText: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textMuted,
        marginTop: -SPACING.sm,
        marginBottom: SPACING.md,
    },
    intercropToggleRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
        backgroundColor: COLORS.background,
        borderRadius: RADIUS.md,
        borderWidth: 1,
        borderColor: COLORS.border,
        padding: SPACING.sm + 2,
    },
    intercropToggleText: {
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
    parentSelect: {
        marginTop: SPACING.md,
        marginBottom: 0,
    },
    statusBlock: {
        marginBottom: SPACING.md,
    },
    statusBlockHighlighted: {
        backgroundColor: COLORS.primaryTint,
        borderWidth: 1.5,
        borderColor: COLORS.primary,
        borderRadius: RADIUS.md,
        padding: SPACING.sm + 2,
    },
    statusLabelHighlighted: {
        color: COLORS.primary,
        fontWeight: "800",
    },
    statusFocusHint: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.primary,
        fontWeight: "600",
        marginTop: SPACING.xs + 2,
    },
    statusRow: {
        flexDirection: "row",
        gap: SPACING.sm,
    },
    statusPill: {
        flex: 1,
        alignItems: "center",
        paddingVertical: SPACING.sm + 2,
        borderRadius: RADIUS.md,
        borderWidth: 1.5,
        borderColor: COLORS.border,
        backgroundColor: COLORS.background,
    },
    statusPillSelected: {
        borderColor: COLORS.primary,
        backgroundColor: COLORS.primaryTint,
    },
    statusPillText: {
        fontSize: FONT_SIZES.xs + 1,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    statusPillTextSelected: {
        color: COLORS.primary,
        fontWeight: "800",
    },
});
