import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, Check } from "lucide-react-native";
import { useEffect, useMemo, useRef } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { AppCard, AppDatePicker, AppInput, AppSelect, FormStickyFooter, PhoneContactPicker, ScreenWrapper, ViewingOldYearBanner } from "@/components/ui";
import { COLORS, CONTACT_TYPE, EXPENSE_ALLOCATION_SCOPE, EXPENSE_SPLIT_MODE, FONT_SIZES, META_MEMBER_TYPE, PAYMENT_MODE, RADIUS, SPACING, TOUCH_TARGET, WAGE_TYPE } from "@/constants";
import { contactService, cropService, farmService, labourService, userFarmMetaService } from "@/services";
import { showErrorToast, useAppStore } from "@/store";
import type { ICreateLabourPayload, IUpdateLabourPayload } from "@/types";
import { extractApiErrorMessage, extractFirstFormError, formatRupees, getActiveContactsList, getOpenFarmsForYear, getTodayIsoDate, resolveCropAllocationPayload, sanitizeDecimalInput } from "@/utils";
import { labourFormSchema, type TLabourFormValues, toRupeePaise } from "@/validations";

const WAGE_TYPES_LIST: WAGE_TYPE[] = [WAGE_TYPE.DAILY, WAGE_TYPE.CONTRACT, WAGE_TYPE.MONTHLY];
const PAYMENT_MODES_LIST = [PAYMENT_MODE.CASH, PAYMENT_MODE.UPI, PAYMENT_MODE.BANK, PAYMENT_MODE.CHEQUE] as const;

const computeManDays = (wStr: string, dStr: string, hwStr: string, hdStr: string): number => {
    const w = Math.max(0, Number(wStr || 0));
    const d = Number(dStr || 0) > 0 ? Number(dStr) : w > 0 ? 1 : 0;
    const hw = Math.max(0, Number(hwStr || 0));
    const hd = Number(hdStr || 0) > 0 ? Number(hdStr) : hw > 0 ? 1 : 0;
    return Number((w * d + hw * hd * 0.5).toFixed(2));
};

export default function LabourFormScreen() {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const activeFarmYear = useAppStore((state) => state.activeFarmYear);

    const params = useLocalSearchParams<{
        id?: string;
        defaultFarmId?: string;
        defaultCropId?: string;
        defaultWageType?: WAGE_TYPE;
    }>();
    const labourId = params.id;
    const isEditMode = Boolean(labourId);
    const hydratedRecordIdRef = useRef<string | null>(null);

    const { data: farms = [], isLoading: isLoadingFarms } = useQuery({
        queryKey: ["farms"],
        queryFn: () => farmService.getAll(),
    });

    const { data: existingLabour, isLoading: isLoadingLabour } = useQuery({
        queryKey: ["labour", labourId],
        queryFn: () => labourService.getById(labourId as string),
        enabled: isEditMode && Boolean(labourId),
    });

    const effectiveFarmYearId = existingLabour?.farmYearId || activeFarmYear?.id || "";

    const { data: crops = [], isLoading: isLoadingCrops } = useQuery({
        queryKey: ["crops", effectiveFarmYearId],
        queryFn: () => cropService.getAll({ farmYearId: effectiveFarmYearId }),
        enabled: Boolean(effectiveFarmYearId),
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
    } = useForm<TLabourFormValues>({
        resolver: zodResolver(labourFormSchema),
        defaultValues: {
            isEditMode,
            farmYearId: effectiveFarmYearId,
            farmId: params.defaultFarmId || "",
            workDate: getTodayIsoDate(),
            workTitle: "",
            wageType: params.defaultWageType && WAGE_TYPES_LIST.includes(params.defaultWageType) ? params.defaultWageType : WAGE_TYPE.DAILY,
            workerCount: "1",
            days: "1",
            halfDayWorkerCount: "",
            halfDayCount: "",
            rate: "",
            totalAmount: "",
            allocationScope: EXPENSE_ALLOCATION_SCOPE.SINGLE_CROP,
            splitMode: EXPENSE_SPLIT_MODE.FULL,
            cropIds: params.defaultCropId ? [params.defaultCropId] : [],
            customAllocations: {},
            contactId: "",
            newWorkerName: "",
            newWorkerPhone: "",
            paymentChoice: "FULL",
            paidAmount: "",
            paymentMode: PAYMENT_MODE.CASH,
            paidByContactId: "",
            paymentReferenceNo: "",
            notes: "",
        },
    });

    useEffect(() => {
        if (effectiveFarmYearId && !isEditMode) {
            setValue("farmYearId", effectiveFarmYearId);
        }
    }, [effectiveFarmYearId, isEditMode, setValue]);

    useEffect(() => {
        if (isEditMode && existingLabour && hydratedRecordIdRef.current !== existingLabour.id) {
            hydratedRecordIdRef.current = existingLabour.id;
            const customMap: Record<string, string> = {};
            const cropIds = (existingLabour.expense?.allocations || []).map((a) => {
                customMap[a.cropId] = String(Number(a.allocatedAmount));
                return a.cropId;
            });
            reset({
                isEditMode: true,
                farmYearId: existingLabour.farmYearId,
                farmId: existingLabour.farmId || "",
                workDate: String(existingLabour.workDate).slice(0, 10),
                workTitle: existingLabour.workTitle,
                wageType: existingLabour.wageType,
                workerCount: String(existingLabour.workerCount ?? 1),
                days: existingLabour.days != null ? String(Number(existingLabour.days)) : "",
                halfDayWorkerCount: existingLabour.halfDayWorkerCount && existingLabour.halfDayWorkerCount > 0 ? String(existingLabour.halfDayWorkerCount) : "",
                halfDayCount: existingLabour.halfDayCount != null && Number(existingLabour.halfDayCount) > 0 ? String(Number(existingLabour.halfDayCount)) : "",
                rate: existingLabour.rate != null ? String(Number(existingLabour.rate)) : "",
                totalAmount: String(Number(existingLabour.totalAmount)),
                allocationScope: existingLabour.allocationScope,
                splitMode: existingLabour.splitMode,
                cropIds,
                customAllocations: customMap,
                contactId: existingLabour.contactId || "",
                newWorkerName: "",
                newWorkerPhone: "",
                paymentChoice: "FULL",
                paidAmount: String(Number(existingLabour.paidAmount || 0)),
                paymentMode: PAYMENT_MODE.CASH,
                paidByContactId: "",
                paymentReferenceNo: "",
                notes: existingLabour.notes || "",
            });
        }
    }, [isEditMode, existingLabour, reset]);

    useEffect(() => {
        if (!isEditMode && !isLoadingCrops && crops.length === 0) {
            setValue("allocationScope", EXPENSE_ALLOCATION_SCOPE.GENERAL);
            setValue("splitMode", EXPENSE_SPLIT_MODE.NONE);
            setValue("cropIds", []);
        }
    }, [isEditMode, isLoadingCrops, crops.length, setValue]);

    const selectedWageType = watch("wageType");
    const selectedFarmId = watch("farmId");
    const selectedScope = watch("allocationScope");
    const selectedSplitMode = watch("splitMode");
    const selectedCropIds = watch("cropIds");
    const customAllocations = watch("customAllocations");
    const currentWorkers = watch("workerCount");
    const currentDays = watch("days");
    const currentHalfWorkers = watch("halfDayWorkerCount");
    const currentHalfDays = watch("halfDayCount");
    const currentRate = watch("rate");
    const currentTotal = watch("totalAmount");
    const selectedContactId = watch("contactId");
    const selectedPaymentChoice = watch("paymentChoice");
    const currentPaidAmount = watch("paidAmount");

    const { data: farmMetas = [] } = useQuery({
        queryKey: ["userFarmMetas", selectedFarmId, effectiveFarmYearId],
        queryFn: () => userFarmMetaService.getAll({ farmId: selectedFarmId, farmYearId: effectiveFarmYearId }),
        enabled: Boolean(selectedFarmId) && Boolean(effectiveFarmYearId) && !isEditMode,
    });

    const filteredCrops = useMemo(() => {
        if (!selectedFarmId) {
            return crops;
        }
        return crops.filter((crop) => crop.farmId === selectedFarmId);
    }, [crops, selectedFarmId]);

    const selectableFarms = useMemo(() => getOpenFarmsForYear(farms, effectiveFarmYearId, existingLabour?.farmId), [farms, effectiveFarmYearId, existingLabour?.farmId]);

    const farmOptions = useMemo(() => {
        const list = [{ label: t("expenses.allFarmsOptional"), value: "" }];
        for (const farm of selectableFarms) {
            list.push({
                label: `${farm.name} (${Number(farm.areaValue)} ${t(`farms.areaUnits.${farm.areaUnit}`)})`,
                value: farm.id,
            });
        }
        return list;
    }, [selectableFarms, t]);

    const effectiveTotalPaise = useMemo(() => {
        const explicit = toRupeePaise(currentTotal);
        if (explicit > 0) {
            return explicit;
        }
        const w = Math.max(1, Number(currentWorkers || 1));
        const d = Number(currentDays || 0) > 0 ? Number(currentDays) : 1;
        const r = Number(currentRate || 0);
        return r > 0 ? Math.round(w * d * r * 100) : 0;
    }, [currentTotal, currentWorkers, currentDays, currentRate]);

    const isCreditLabour = isEditMode ? effectiveTotalPaise > toRupeePaise(existingLabour?.paidAmount || 0) : selectedPaymentChoice !== "FULL";

    const workerOptions = useMemo(() => {
        const opts: Array<{ label: string; value: string; subtitle?: string; badge?: string; isAction?: boolean; isMuted?: boolean }> = [];
        if (!isCreditLabour) {
            opts.push({ label: t("labours.noWorkerOptional"), value: "", isMuted: true });
        }
        opts.push({ label: t("labours.newWorkerOption"), value: "__NEW__", isAction: true });
        const sortedContacts = [...getActiveContactsList(contacts, existingLabour?.contactId)]
            .filter((c) => !c.isSelf)
            .sort((a, b) => {
                const aIsWorker = a.contactType === CONTACT_TYPE.WORKER ? 0 : 1;
                const bIsWorker = b.contactType === CONTACT_TYPE.WORKER ? 0 : 1;
                return aIsWorker - bIsWorker || a.name.localeCompare(b.name);
            });
        for (const c of sortedContacts) {
            opts.push({
                label: c.name,
                value: c.id,
                ...(c.phone ? { subtitle: c.phone } : {}),
                badge: t(`contacts.types.${c.contactType}`),
            });
        }
        return opts;
    }, [contacts, isCreditLabour, t, existingLabour?.contactId]);

    const paidByOptions = useMemo(() => {
        const partnerIds = new Set(
            farmMetas
                .filter((m) => m.memberType === META_MEMBER_TYPE.PARTNER || m.memberType === META_MEMBER_TYPE.MANAGER)
                .map((m) => m.contactId)
                .filter(Boolean),
        );
        const selfContact = contacts.find((c) => c.isSelf);
        const opts = [{ label: selfContact ? `${t("expenses.paidBySelf")} (${selfContact.name})` : t("expenses.paidBySelf"), value: "" }];
        for (const c of contacts) {
            if (!c.isSelf && partnerIds.has(c.id)) {
                opts.push({ label: c.name, value: c.id });
            }
        }
        return opts;
    }, [contacts, farmMetas, t]);

    const farmNameById = useMemo(() => new Map(farms.map((f) => [f.id, f.name])), [farms]);

    const customSumPaise = useMemo(() => {
        return selectedCropIds.reduce((sum, id) => sum + toRupeePaise(customAllocations[id]), 0);
    }, [selectedCropIds, customAllocations]);

    const effectiveManDays = useMemo(() => computeManDays(currentWorkers, currentDays, currentHalfWorkers, currentHalfDays), [currentWorkers, currentDays, currentHalfWorkers, currentHalfDays]);

    const recalculateTotalFromInputs = (nextWorkersStr: string, nextDaysStr: string, nextHalfWorkersStr: string, nextHalfDaysStr: string, nextRateStr: string) => {
        const manDays = computeManDays(nextWorkersStr, nextDaysStr, nextHalfWorkersStr, nextHalfDaysStr);
        const r = Number(nextRateStr || 0);
        if (manDays > 0 && r > 0) {
            const total = Number((manDays * r).toFixed(2));
            setValue("totalAmount", String(total), { shouldValidate: true });
        }
    };

    const handleWageTypeSwitch = (wt: WAGE_TYPE) => {
        setValue("wageType", wt);
        if (wt === WAGE_TYPE.CONTRACT) {
            setValue("days", "");
            setValue("halfDayWorkerCount", "");
            setValue("halfDayCount", "");
            setValue("rate", "");
        } else if (!currentDays && !currentHalfWorkers) {
            setValue("days", "1");
        }
    };

    const toggleCropSelection = (cropId: string) => {
        const exists = selectedCropIds.includes(cropId);
        if (selectedScope === EXPENSE_ALLOCATION_SCOPE.SINGLE_CROP) {
            if (exists) {
                setValue("cropIds", [], { shouldValidate: true });
                return;
            }
            setValue("cropIds", [cropId], { shouldValidate: true });
            const pickedCrop = crops.find((c) => c.id === cropId);
            if (pickedCrop && !selectedFarmId) {
                setValue("farmId", pickedCrop.farmId);
            }
            return;
        }
        const updated = exists ? selectedCropIds.filter((id) => id !== cropId) : [...selectedCropIds, cropId];
        setValue("cropIds", updated, { shouldValidate: true });
    };

    const switchScope = (scope: EXPENSE_ALLOCATION_SCOPE) => {
        setValue("allocationScope", scope, { shouldValidate: true });
        if (scope === EXPENSE_ALLOCATION_SCOPE.GENERAL) {
            setValue("splitMode", EXPENSE_SPLIT_MODE.NONE);
            setValue("cropIds", []);
        } else if (scope === EXPENSE_ALLOCATION_SCOPE.SINGLE_CROP) {
            setValue("splitMode", EXPENSE_SPLIT_MODE.FULL);
            if (selectedCropIds.length > 1) {
                setValue("cropIds", [selectedCropIds[0]]);
            }
        } else {
            setValue("splitMode", selectedSplitMode === EXPENSE_SPLIT_MODE.NONE || selectedSplitMode === EXPENSE_SPLIT_MODE.FULL ? EXPENSE_SPLIT_MODE.PROPORTIONAL_AREA : selectedSplitMode);
        }
    };

    const saveMutation = useMutation({
        mutationFn: async (values: TLabourFormValues) => {
            const workerCount = values.workerCount ? Math.max(0, Number(values.workerCount)) : 0;
            const days = values.days ? Number(values.days) : null;
            const halfDayWorkerCount = values.wageType === WAGE_TYPE.DAILY && values.halfDayWorkerCount ? Math.max(0, Number(values.halfDayWorkerCount)) : 0;
            const halfDayCount = halfDayWorkerCount > 0 ? (values.halfDayCount && Number(values.halfDayCount) > 0 ? Number(values.halfDayCount) : 1) : 0;
            const rate = values.rate ? Number(values.rate) : null;
            const explicitTotal = values.totalAmount ? Number(values.totalAmount) : undefined;
            const allocationPayload = resolveCropAllocationPayload(values.allocationScope, values.splitMode, values.cropIds, values.customAllocations);

            const workerPayload =
                values.contactId === "__NEW__"
                    ? {
                          contactName: values.newWorkerName.trim(),
                          contactType: CONTACT_TYPE.WORKER,
                          ...(values.newWorkerPhone.trim() ? { contactPhone: values.newWorkerPhone.trim() } : {}),
                      }
                    : values.contactId
                      ? { contactId: values.contactId }
                      : { contactId: null };

            if (isEditMode && labourId) {
                if (Number(existingLabour?.paidAmount || 0) > 0 && explicitTotal !== undefined && toRupeePaise(explicitTotal) < toRupeePaise(existingLabour?.paidAmount)) {
                    throw new Error(t("expenses.minTotalEditHint", { amount: formatRupees(existingLabour?.paidAmount) }));
                }
                const updatePayload: IUpdateLabourPayload = {
                    farmYearId: effectiveFarmYearId,
                    farmId: values.farmId || null,
                    workDate: values.workDate,
                    workTitle: values.workTitle.trim(),
                    wageType: values.wageType,
                    workerCount,
                    days,
                    halfDayWorkerCount,
                    halfDayCount,
                    rate,
                    ...(explicitTotal !== undefined ? { totalAmount: explicitTotal } : {}),
                    ...allocationPayload,
                    ...workerPayload,
                    notes: values.notes.trim() || null,
                };
                return labourService.update(labourId, updatePayload);
            }

            const manDays = computeManDays(values.workerCount, values.days, values.halfDayWorkerCount, values.halfDayCount);
            const totalPaise = toRupeePaise(explicitTotal ?? (rate && manDays > 0 ? manDays * rate : 0));
            const paidAmount = values.paymentChoice === "FULL" ? totalPaise / 100 : values.paymentChoice === "PARTIAL" ? Number(values.paidAmount || 0) : 0;

            const createPayload: ICreateLabourPayload = {
                farmYearId: effectiveFarmYearId,
                farmId: values.farmId || null,
                workDate: values.workDate,
                workTitle: values.workTitle.trim(),
                wageType: values.wageType,
                workerCount,
                days,
                halfDayWorkerCount,
                halfDayCount,
                rate,
                ...(explicitTotal !== undefined ? { totalAmount: explicitTotal } : {}),
                ...allocationPayload,
                ...(values.contactId === "__NEW__"
                    ? {
                          contactName: values.newWorkerName.trim(),
                          contactType: CONTACT_TYPE.WORKER,
                          ...(values.newWorkerPhone.trim() ? { contactPhone: values.newWorkerPhone.trim() } : {}),
                      }
                    : values.contactId
                      ? { contactId: values.contactId }
                      : {}),
                paidAmount,
                ...(paidAmount > 0 && values.paidByContactId ? { paidByContactId: values.paidByContactId } : {}),
                paymentMode: values.paymentMode,
                paymentReferenceNo: values.paymentReferenceNo.trim() || null,
                notes: values.notes.trim() || null,
            };
            return labourService.create(createPayload);
        },
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["labours"] }),
                queryClient.invalidateQueries({ queryKey: ["labour", labourId] }),
                queryClient.invalidateQueries({ queryKey: ["expenses"] }),
                queryClient.invalidateQueries({ queryKey: ["contacts"] }),
                queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
                queryClient.invalidateQueries({ queryKey: ["pendingDues"] }),
                queryClient.invalidateQueries({ queryKey: ["settlementCalculate"] }),
            ]);
            router.back();
        },
        onError: (error) => {
            const msg = error instanceof Error && !("response" in error) ? error.message : extractApiErrorMessage(error);
            showErrorToast(msg);
        },
    });

    const previewPendingPaise = useMemo(() => {
        if (selectedPaymentChoice === "FULL") {
            return 0;
        }
        if (selectedPaymentChoice === "UNPAID") {
            return effectiveTotalPaise;
        }
        return Math.max(0, effectiveTotalPaise - toRupeePaise(currentPaidAmount));
    }, [selectedPaymentChoice, effectiveTotalPaise, currentPaidAmount]);

    const isFormReady = !(isEditMode && isLoadingLabour) && !isLoadingFarms;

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
                                showErrorToast(firstKey ? t(firstKey) : t("validation.amountInvalid"));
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
                <Text style={styles.title}>{isEditMode ? t("labours.editTitle") : t("labours.addLabour")}</Text>
            </View>

            {!isEditMode ? <ViewingOldYearBanner /> : null}

            {!isFormReady ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={COLORS.primary} />
                </View>
            ) : (
                <>
                    {/* Section 1: Wage Type, Date & Work Title */}
                    <AppCard style={styles.card}>
                        <Text style={styles.sectionTitle}>{t("labours.workSectionTitle")}</Text>

                        <Text style={styles.fieldLabel}>{t("labours.wageTypeLabel")}</Text>
                        <View style={styles.wageTypeRow}>
                            {WAGE_TYPES_LIST.map((wt) => {
                                const isActive = selectedWageType === wt;
                                return (
                                    <Pressable key={wt} onPress={() => handleWageTypeSwitch(wt)} style={[styles.wageTypePill, isActive && styles.wageTypePillActive]}>
                                        <Text style={[styles.wageTypeText, isActive && styles.wageTypeTextActive]} numberOfLines={1}>
                                            {t(`labours.wageTypes.${wt}`)}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </View>
                        <Text style={styles.hintSubtext}>{t(`labours.wageTypeHints.${selectedWageType}`)}</Text>

                        <View style={styles.fieldSpacing}>
                            <Controller
                                control={control}
                                name="workDate"
                                render={({ field: { value, onChange } }) => (
                                    <AppDatePicker
                                        label={t("labours.dateLabel")}
                                        value={value}
                                        onChange={onChange}
                                        allowClear={false}
                                        error={errors.workDate?.message ? t(errors.workDate.message) : undefined}
                                    />
                                )}
                            />
                        </View>

                        <Controller
                            control={control}
                            name="workTitle"
                            render={({ field: { value, onChange, onBlur } }) => (
                                <AppInput
                                    label={t("labours.workTitleLabel")}
                                    placeholder={t("labours.workTitlePlaceholder")}
                                    value={value}
                                    onChangeText={onChange}
                                    onBlur={onBlur}
                                    error={errors.workTitle?.message ? t(errors.workTitle.message) : undefined}
                                />
                            )}
                        />
                    </AppCard>

                    {/* Section 2: Farm & Crop Allocation */}
                    <AppCard style={styles.card}>
                        <Text style={styles.sectionTitle}>{t("labours.allocationSectionTitle")}</Text>

                        <Controller
                            control={control}
                            name="farmId"
                            render={({ field: { value, onChange } }) => (
                                <AppSelect
                                    label={t("expenses.farmOptionalLabel")}
                                    value={value}
                                    options={farmOptions}
                                    onChange={(nextFarm) => {
                                        onChange(nextFarm);
                                        if (nextFarm) {
                                            const kept = selectedCropIds.filter((id) => crops.find((c) => c.id === id)?.farmId === nextFarm);
                                            setValue("cropIds", kept);
                                        }
                                    }}
                                />
                            )}
                        />

                        <Text style={styles.fieldLabel}>{t("expenses.scopeLabel")}</Text>
                        <View style={styles.scopeRow}>
                            {[EXPENSE_ALLOCATION_SCOPE.SINGLE_CROP, EXPENSE_ALLOCATION_SCOPE.MULTI_CROP, EXPENSE_ALLOCATION_SCOPE.GENERAL].map((scope) => {
                                const isActive = selectedScope === scope;
                                return (
                                    <Pressable key={scope} onPress={() => switchScope(scope)} style={[styles.scopeTab, isActive && styles.scopeTabActive]}>
                                        <Text style={[styles.scopeText, isActive && styles.scopeTextActive]}>{t(`expenses.scopes.${scope}`)}</Text>
                                    </Pressable>
                                );
                            })}
                        </View>

                        {selectedScope === EXPENSE_ALLOCATION_SCOPE.GENERAL ? (
                            <View style={styles.generalHintBox}>
                                <Text style={styles.generalHintText}>{t("expenses.generalHint")}</Text>
                            </View>
                        ) : (
                            <View style={styles.cropsBox}>
                                <Text style={styles.fieldLabel}>{selectedScope === EXPENSE_ALLOCATION_SCOPE.SINGLE_CROP ? t("expenses.cropSelectLabel") : t("expenses.multiCropSelectLabel")}</Text>

                                {filteredCrops.length === 0 ? (
                                    <Text style={styles.noCropsNote}>{t("crops.emptyTitle")}</Text>
                                ) : (
                                    filteredCrops.map((crop) => {
                                        const isChecked = selectedCropIds.includes(crop.id);
                                        return (
                                            <Pressable key={crop.id} onPress={() => toggleCropSelection(crop.id)} style={[styles.cropCheckRow, isChecked && styles.cropCheckRowActive]}>
                                                <View style={[styles.checkBox, isChecked && styles.checkBoxActive]}>{isChecked ? <Check size={13} color={COLORS.textOnPrimary} /> : null}</View>
                                                <View style={styles.cropCheckTextCol}>
                                                    <Text style={styles.cropCheckName}>{crop.cropName}</Text>
                                                    <Text style={styles.cropCheckSub}>
                                                        {farmNameById.get(crop.farmId) || ""} • {t(`crops.seasons.${crop.seasonType}`)}
                                                        {crop.areaValue ? ` • ${Number(crop.areaValue)} ${t(`farms.areaUnits.${crop.areaUnit}`)}` : ""}
                                                    </Text>
                                                </View>
                                            </Pressable>
                                        );
                                    })
                                )}
                                {errors.cropIds?.message ? <Text style={styles.errorText}>{t(errors.cropIds.message)}</Text> : null}

                                {selectedScope === EXPENSE_ALLOCATION_SCOPE.MULTI_CROP && selectedCropIds.length > 1 ? (
                                    <View style={styles.splitSection}>
                                        <Text style={styles.fieldLabel}>{t("expenses.splitModeLabel")}</Text>
                                        <View style={styles.scopeRow}>
                                            {[EXPENSE_SPLIT_MODE.PROPORTIONAL_AREA, EXPENSE_SPLIT_MODE.EQUAL, EXPENSE_SPLIT_MODE.CUSTOM].map((mode) => {
                                                const isActive = selectedSplitMode === mode;
                                                return (
                                                    <Pressable
                                                        key={mode}
                                                        onPress={() => setValue("splitMode", mode, { shouldValidate: true })}
                                                        style={[styles.scopeTab, isActive && styles.scopeTabActive]}
                                                    >
                                                        <Text style={[styles.scopeText, isActive && styles.scopeTextActive]} numberOfLines={1}>
                                                            {t(`expenses.splitModes.${mode}`)}
                                                        </Text>
                                                    </Pressable>
                                                );
                                            })}
                                        </View>

                                        {selectedSplitMode === EXPENSE_SPLIT_MODE.CUSTOM ? (
                                            <View style={styles.customSplitList}>
                                                {selectedCropIds.map((cropId) => {
                                                    const c = crops.find((item) => item.id === cropId);
                                                    return (
                                                        <View key={cropId} style={styles.customSplitRow}>
                                                            <Text style={styles.customSplitName} numberOfLines={1}>
                                                                {c?.cropName || cropId}
                                                            </Text>
                                                            <View style={styles.customSplitInputWrap}>
                                                                <Text style={styles.rupeeSmall}>₹</Text>
                                                                <TextInput
                                                                    style={styles.customSplitInput}
                                                                    keyboardType="decimal-pad"
                                                                    placeholder="0"
                                                                    placeholderTextColor={COLORS.textMuted}
                                                                    value={customAllocations[cropId] || ""}
                                                                    onChangeText={(txt) =>
                                                                        setValue("customAllocations", { ...customAllocations, [cropId]: sanitizeDecimalInput(txt) }, { shouldValidate: true })
                                                                    }
                                                                />
                                                            </View>
                                                        </View>
                                                    );
                                                })}
                                                <Text style={[styles.splitSumHint, customSumPaise === effectiveTotalPaise ? { color: COLORS.success } : { color: COLORS.danger }]}>
                                                    {t("expenses.customSplitSum", {
                                                        sum: formatRupees(customSumPaise / 100),
                                                        total: formatRupees(effectiveTotalPaise / 100),
                                                    })}
                                                </Text>
                                                {typeof errors.customAllocations?.message === "string" ? <Text style={styles.errorText}>{t(errors.customAllocations.message)}</Text> : null}
                                            </View>
                                        ) : null}
                                    </View>
                                ) : null}
                            </View>
                        )}
                    </AppCard>

                    {/* Section 3: Workers, Days (Full + Half Day), Rate & Total */}
                    <AppCard style={styles.card}>
                        <Text style={styles.sectionTitle}>{t("labours.amountSectionTitle")}</Text>

                        {selectedWageType === WAGE_TYPE.DAILY ? <Text style={styles.subGroupTitle}>{t("labours.fullDayTitle")}</Text> : null}

                        <View style={styles.row}>
                            <View style={styles.col}>
                                <Controller
                                    control={control}
                                    name="workerCount"
                                    render={({ field: { value, onChange } }) => (
                                        <AppInput
                                            label={t("labours.workerCountLabel")}
                                            placeholder={selectedWageType === WAGE_TYPE.DAILY ? "0" : "1"}
                                            keyboardType="number-pad"
                                            value={value}
                                            onChangeText={(txt) => {
                                                const digits = txt.replace(/[^0-9]/g, "");
                                                onChange(digits);
                                                recalculateTotalFromInputs(digits, currentDays, currentHalfWorkers, currentHalfDays, currentRate);
                                            }}
                                            error={errors.workerCount?.message ? t(errors.workerCount.message) : undefined}
                                        />
                                    )}
                                />
                            </View>
                            {selectedWageType !== WAGE_TYPE.CONTRACT ? (
                                <View style={styles.col}>
                                    <Controller
                                        control={control}
                                        name="days"
                                        render={({ field: { value, onChange } }) => (
                                            <AppInput
                                                label={selectedWageType === WAGE_TYPE.MONTHLY ? t("labours.monthsLabel") : t("labours.daysLabel")}
                                                placeholder="1"
                                                keyboardType="decimal-pad"
                                                value={value}
                                                onChangeText={(txt) => {
                                                    const sanitized = sanitizeDecimalInput(txt);
                                                    onChange(sanitized);
                                                    recalculateTotalFromInputs(currentWorkers, sanitized, currentHalfWorkers, currentHalfDays, currentRate);
                                                }}
                                                error={errors.days?.message ? t(errors.days.message) : undefined}
                                            />
                                        )}
                                    />
                                </View>
                            ) : null}
                        </View>

                        {selectedWageType === WAGE_TYPE.DAILY ? (
                            <View style={styles.halfDayBox}>
                                <Text style={styles.subGroupTitle}>{t("labours.halfDayTitle")}</Text>
                                <View style={styles.row}>
                                    <View style={styles.col}>
                                        <Controller
                                            control={control}
                                            name="halfDayWorkerCount"
                                            render={({ field: { value, onChange } }) => (
                                                <AppInput
                                                    label={t("labours.workerCountLabel")}
                                                    placeholder="0"
                                                    keyboardType="number-pad"
                                                    value={value}
                                                    onChangeText={(txt) => {
                                                        const digits = txt.replace(/[^0-9]/g, "");
                                                        onChange(digits);
                                                        let nextHalfDays = currentHalfDays;
                                                        if (Number(digits) > 0 && !currentHalfDays) {
                                                            nextHalfDays = "1";
                                                            setValue("halfDayCount", "1");
                                                        } else if ((!digits || Number(digits) === 0) && currentHalfDays) {
                                                            nextHalfDays = "";
                                                            setValue("halfDayCount", "");
                                                        }
                                                        recalculateTotalFromInputs(currentWorkers, currentDays, digits, nextHalfDays, currentRate);
                                                    }}
                                                    containerStyle={styles.noBottomMargin}
                                                    error={errors.halfDayWorkerCount?.message ? t(errors.halfDayWorkerCount.message) : undefined}
                                                />
                                            )}
                                        />
                                    </View>
                                    <View style={styles.col}>
                                        <Controller
                                            control={control}
                                            name="halfDayCount"
                                            render={({ field: { value, onChange } }) => (
                                                <AppInput
                                                    label={t("labours.halfDayCountLabel")}
                                                    placeholder="0"
                                                    keyboardType="decimal-pad"
                                                    value={value}
                                                    onChangeText={(txt) => {
                                                        const sanitized = sanitizeDecimalInput(txt);
                                                        onChange(sanitized);
                                                        recalculateTotalFromInputs(currentWorkers, currentDays, currentHalfWorkers, sanitized, currentRate);
                                                    }}
                                                    containerStyle={styles.noBottomMargin}
                                                    error={errors.halfDayCount?.message ? t(errors.halfDayCount.message) : undefined}
                                                />
                                            )}
                                        />
                                    </View>
                                </View>
                            </View>
                        ) : null}

                        {selectedWageType === WAGE_TYPE.DAILY && effectiveManDays > 0 ? (
                            <Text style={styles.manDaysSummary}>{t("labours.effectiveDaysPreview", { manDays: effectiveManDays })}</Text>
                        ) : null}

                        <View style={styles.rateNoteBox}>
                            <Text style={styles.rateNoteText}>
                                {selectedWageType === WAGE_TYPE.CONTRACT
                                    ? t("labours.contractAmountNote")
                                    : selectedWageType === WAGE_TYPE.MONTHLY
                                      ? t("labours.monthlyRateNote")
                                      : t("labours.rateUnitNote")}
                            </Text>
                        </View>

                        <View style={styles.row}>
                            {selectedWageType !== WAGE_TYPE.CONTRACT ? (
                                <View style={styles.col}>
                                    <Controller
                                        control={control}
                                        name="rate"
                                        render={({ field: { value, onChange } }) => (
                                            <AppInput
                                                label={t("labours.rateLabel")}
                                                placeholder="0"
                                                keyboardType="decimal-pad"
                                                prefixText="₹"
                                                value={value}
                                                onChangeText={(txt) => {
                                                    const sanitized = sanitizeDecimalInput(txt);
                                                    onChange(sanitized);
                                                    recalculateTotalFromInputs(currentWorkers, currentDays, currentHalfWorkers, currentHalfDays, sanitized);
                                                }}
                                                error={errors.rate?.message ? t(errors.rate.message) : undefined}
                                            />
                                        )}
                                    />
                                </View>
                            ) : null}
                            <View style={styles.col}>
                                <Controller
                                    control={control}
                                    name="totalAmount"
                                    render={({ field: { value, onChange } }) => (
                                        <AppInput
                                            label={t("labours.totalAmountLabel")}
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

                        {isEditMode && Number(existingLabour?.paidAmount || 0) > 0 ? (
                            <Text style={styles.minEditHint}>{t("expenses.minTotalEditHint", { amount: formatRupees(existingLabour?.paidAmount) })}</Text>
                        ) : null}
                    </AppCard>

                    {/* Section 4: Worker / Muqaddam */}
                    <AppCard style={styles.card}>
                        <Text style={styles.sectionTitle}>{t("labours.workerSectionTitle")}</Text>

                        <Controller
                            control={control}
                            name="contactId"
                            render={({ field: { value, onChange } }) => (
                                <AppSelect
                                    label={isCreditLabour ? t("labours.workerRequiredLabel") : t("labours.workerSelectLabel")}
                                    value={value}
                                    options={workerOptions}
                                    onChange={onChange}
                                    searchable
                                    error={errors.contactId?.message ? t(errors.contactId.message) : undefined}
                                />
                            )}
                        />

                        {selectedContactId === "__NEW__" ? (
                            <View style={styles.newWorkerBox}>
                                <PhoneContactPicker
                                    existingContacts={contacts}
                                    onSelectExistingContact={(matched) => {
                                        setValue("contactId", matched.id, { shouldValidate: true });
                                        setValue("newWorkerName", "");
                                        setValue("newWorkerPhone", "");
                                    }}
                                    onPick={({ name, phone }) => {
                                        setValue("newWorkerName", name, { shouldValidate: true });
                                        setValue("newWorkerPhone", phone, { shouldValidate: true });
                                    }}
                                />

                                <Controller
                                    control={control}
                                    name="newWorkerName"
                                    render={({ field: { value, onChange } }) => (
                                        <AppInput
                                            label={t("labours.newWorkerNameLabel")}
                                            placeholder={t("labours.newWorkerNameLabel")}
                                            value={value}
                                            onChangeText={onChange}
                                            error={errors.newWorkerName?.message ? t(errors.newWorkerName.message) : undefined}
                                        />
                                    )}
                                />
                                <Controller
                                    control={control}
                                    name="newWorkerPhone"
                                    render={({ field: { value, onChange } }) => (
                                        <AppInput
                                            label={t("labours.newWorkerPhoneLabel")}
                                            placeholder="9876543210"
                                            keyboardType="phone-pad"
                                            maxLength={10}
                                            value={value}
                                            onChangeText={(txt) => onChange(txt.replace(/[^0-9]/g, ""))}
                                            error={errors.newWorkerPhone?.message ? t(errors.newWorkerPhone.message) : undefined}
                                        />
                                    )}
                                />
                            </View>
                        ) : null}
                    </AppCard>

                    {/* Section 5: Payment Details (Create Mode Only) */}
                    {!isEditMode ? (
                        <AppCard style={styles.card}>
                            <Text style={styles.sectionTitle}>{t("expenses.paymentSectionTitle")}</Text>

                            <View style={styles.scopeRow}>
                                {(["FULL", "PARTIAL", "UNPAID"] as const).map((choice) => {
                                    const isActive = selectedPaymentChoice === choice;
                                    return (
                                        <Pressable
                                            key={choice}
                                            onPress={() => {
                                                setValue("paymentChoice", choice, { shouldValidate: true });
                                                if (choice === "FULL") {
                                                    setValue("paidAmount", "");
                                                }
                                            }}
                                            style={[styles.scopeTab, isActive && styles.scopeTabActive]}
                                        >
                                            <Text style={[styles.scopeText, isActive && styles.scopeTextActive]} numberOfLines={1}>
                                                {t(`expenses.paymentChoices.${choice}`)}
                                            </Text>
                                        </Pressable>
                                    );
                                })}
                            </View>

                            {selectedPaymentChoice === "PARTIAL" ? (
                                <View style={styles.fieldSpacing}>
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
                                    {effectiveTotalPaise > 0 ? <Text style={styles.pendingHint}>{t("expenses.pendingPreview", { amount: formatRupees(previewPendingPaise / 100) })}</Text> : null}
                                </View>
                            ) : null}

                            {selectedPaymentChoice !== "UNPAID" ? (
                                <>
                                    <Text style={[styles.fieldLabel, { marginTop: SPACING.md }]}>{t("expenses.paymentModeLabel")}</Text>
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

                                    {paidByOptions.length > 1 ? (
                                        <View style={styles.fieldSpacing}>
                                            <Controller
                                                control={control}
                                                name="paidByContactId"
                                                render={({ field: { value, onChange } }) => <AppSelect label={t("expenses.paidByLabel")} value={value} options={paidByOptions} onChange={onChange} />}
                                            />
                                        </View>
                                    ) : null}

                                    <View style={styles.fieldSpacing}>
                                        <Controller
                                            control={control}
                                            name="paymentReferenceNo"
                                            render={({ field: { value, onChange } }) => (
                                                <AppInput label={t("expenses.referenceNoLabel")} placeholder="UPI Ref / Note" value={value} onChangeText={onChange} />
                                            )}
                                        />
                                    </View>
                                </>
                            ) : null}
                        </AppCard>
                    ) : null}

                    {/* Section 6: Notes */}
                    <AppCard style={styles.card}>
                        <Controller
                            control={control}
                            name="notes"
                            render={({ field: { value, onChange } }) => (
                                <AppInput label={t("expenses.notesLabel")} placeholder={t("expenses.notesPlaceholder")} multiline numberOfLines={3} value={value} onChangeText={onChange} />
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
        fontSize: FONT_SIZES.xl,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    center: {
        paddingVertical: SPACING.xxl,
        alignItems: "center",
    },
    card: {
        marginBottom: SPACING.md,
    },
    sectionTitle: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
        color: COLORS.textPrimary,
        marginBottom: SPACING.sm + 2,
    },
    fieldLabel: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textPrimary,
        marginBottom: 8,
    },
    fieldSpacing: {
        marginTop: SPACING.sm + 2,
    },
    wageTypeRow: {
        flexDirection: "row",
        gap: 6,
    },
    wageTypePill: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 10,
        paddingHorizontal: 6,
        borderRadius: RADIUS.md,
        borderWidth: 1.5,
        borderColor: COLORS.border,
        backgroundColor: COLORS.surface,
    },
    wageTypePillActive: {
        borderColor: COLORS.primary,
        backgroundColor: COLORS.primaryTint,
    },
    wageTypeText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    wageTypeTextActive: {
        color: COLORS.primary,
        fontWeight: "800",
    },
    hintSubtext: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        marginTop: 6,
        marginBottom: 4,
    },
    scopeRow: {
        flexDirection: "row",
        backgroundColor: COLORS.surfaceMuted,
        borderRadius: RADIUS.md,
        padding: 3,
        gap: 4,
    },
    scopeTab: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 8,
        borderRadius: RADIUS.sm,
    },
    scopeTabActive: {
        backgroundColor: COLORS.surface,
        elevation: 1,
    },
    scopeText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    scopeTextActive: {
        color: COLORS.primary,
        fontWeight: "800",
    },
    generalHintBox: {
        backgroundColor: COLORS.primaryTint,
        borderRadius: RADIUS.md,
        padding: SPACING.sm + 2,
        marginTop: SPACING.sm,
    },
    generalHintText: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.primary,
        fontWeight: "700",
        lineHeight: 18,
    },
    cropsBox: {
        marginTop: SPACING.md,
    },
    noCropsNote: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.textMuted,
        fontStyle: "italic",
    },
    cropCheckRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
        padding: SPACING.sm + 2,
        borderRadius: RADIUS.md,
        borderWidth: 1,
        borderColor: COLORS.border,
        marginBottom: SPACING.xs + 2,
    },
    cropCheckRowActive: {
        borderColor: COLORS.primary,
        backgroundColor: COLORS.primaryTint,
    },
    checkBox: {
        width: 22,
        height: 22,
        borderRadius: 6,
        borderWidth: 1.5,
        borderColor: COLORS.border,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: COLORS.surface,
    },
    checkBoxActive: {
        borderColor: COLORS.primary,
        backgroundColor: COLORS.primary,
    },
    cropCheckTextCol: {
        flex: 1,
    },
    cropCheckName: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    cropCheckSub: {
        fontSize: 11,
        color: COLORS.textSecondary,
        marginTop: 1,
    },
    splitSection: {
        marginTop: SPACING.md,
    },
    customSplitList: {
        marginTop: SPACING.sm,
        gap: 8,
    },
    customSplitRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: SPACING.sm,
    },
    customSplitName: {
        flex: 1,
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    customSplitInputWrap: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: COLORS.surface,
        borderWidth: 1,
        borderColor: COLORS.border,
        borderRadius: RADIUS.md,
        paddingHorizontal: SPACING.sm,
        width: 120,
        height: 40,
    },
    rupeeSmall: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textSecondary,
        marginRight: 4,
    },
    customSplitInput: {
        flex: 1,
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    splitSumHint: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "800",
        marginTop: 4,
    },
    row: {
        flexDirection: "row",
        gap: SPACING.sm,
    },
    col: {
        flex: 1,
    },
    subGroupTitle: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "800",
        color: COLORS.primary,
        marginBottom: 6,
    },
    halfDayBox: {
        backgroundColor: COLORS.background,
        borderWidth: 1,
        borderColor: COLORS.border,
        borderRadius: RADIUS.md,
        padding: SPACING.sm + 2,
        marginBottom: SPACING.sm,
    },
    noBottomMargin: {
        marginBottom: 0,
    },
    manDaysSummary: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "800",
        color: COLORS.primary,
        marginBottom: 6,
    },
    rateNoteBox: {
        backgroundColor: COLORS.surfaceMuted,
        borderRadius: RADIUS.sm,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 6,
        marginBottom: SPACING.sm,
    },
    rateNoteText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    minEditHint: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.warning,
        marginTop: 4,
    },
    newWorkerBox: {
        marginTop: SPACING.sm,
        paddingTop: SPACING.sm,
        borderTopWidth: 1,
        borderTopColor: COLORS.surfaceMuted,
    },
    pendingHint: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "800",
        color: COLORS.warning,
        marginTop: 4,
    },
    modesRow: {
        flexDirection: "row",
        gap: 6,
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
    errorText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.danger,
        marginTop: 4,
    },
});
