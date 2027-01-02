import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, Trash2 } from "lucide-react-native";
import { useEffect, useRef } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { AppCard, AppInput, FormStickyFooter, ScreenWrapper } from "@/components/ui";
import { COLORS, COMMON_STATUS, EQUIPMENT_CATEGORY, FONT_SIZES, RADIUS, SPACING, TOUCH_TARGET } from "@/constants";
import { equipmentService } from "@/services";
import { showErrorToast, showSuccessToast } from "@/store";
import { extractApiErrorMessage, extractFirstFormError } from "@/utils";
import { equipmentFormSchema, type TEquipmentFormValues } from "@/validations";

const EQUIPMENT_CATEGORIES_LIST: EQUIPMENT_CATEGORY[] = [
    EQUIPMENT_CATEGORY.TRACTOR,
    EQUIPMENT_CATEGORY.TROLLEY,
    EQUIPMENT_CATEGORY.BULLOCK,
    EQUIPMENT_CATEGORY.SEED_DRILL,
    EQUIPMENT_CATEGORY.THRESHER,
    EQUIPMENT_CATEGORY.ROTAVATOR,
    EQUIPMENT_CATEGORY.CULTIVATOR,
    EQUIPMENT_CATEGORY.HARVESTER,
    EQUIPMENT_CATEGORY.OTHER,
];

export default function EquipmentFormScreen() {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const { id } = useLocalSearchParams<{ id?: string }>();
    const isEditMode = Boolean(id);
    const hydratedRef = useRef<string | null>(null);

    const { data: existingEquipment, isLoading } = useQuery({
        queryKey: ["equipment", id],
        queryFn: () => equipmentService.getById(id as string),
        enabled: isEditMode && Boolean(id),
    });

    const {
        control,
        handleSubmit,
        reset,
        watch,
        setValue,
        formState: { errors },
    } = useForm<TEquipmentFormValues>({
        resolver: zodResolver(equipmentFormSchema),
        defaultValues: {
            name: "",
            category: "",
            brandModel: "",
            notes: "",
            status: COMMON_STATUS.ACTIVE,
        },
    });

    useEffect(() => {
        if (isEditMode && existingEquipment && hydratedRef.current !== existingEquipment.id) {
            hydratedRef.current = existingEquipment.id;
            reset({
                name: existingEquipment.name,
                category: existingEquipment.category,
                brandModel: existingEquipment.brandModel || "",
                notes: existingEquipment.notes || "",
                status: existingEquipment.status === COMMON_STATUS.INACTIVE ? COMMON_STATUS.INACTIVE : COMMON_STATUS.ACTIVE,
            });
        }
    }, [isEditMode, existingEquipment, reset]);

    const selectedCategory = watch("category");

    const saveMutation = useMutation({
        mutationFn: async (values: TEquipmentFormValues) => {
            const payload = {
                name: values.name.trim(),
                category: values.category as EQUIPMENT_CATEGORY,
                brandModel: values.brandModel.trim() || null,
                notes: values.notes.trim() || null,
                status: values.status,
            };
            if (isEditMode && id) {
                return equipmentService.update(id, payload);
            }
            return equipmentService.create(payload);
        },
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["equipments"] }),
                queryClient.invalidateQueries({ queryKey: ["equipment", id] }),
                queryClient.invalidateQueries({ queryKey: ["equipmentReport"] }),
            ]);
            showSuccessToast(isEditMode ? t("common.updated") : t("common.saved"));
            router.back();
        },
        onError: (err) => {
            showErrorToast(extractApiErrorMessage(err));
        },
    });

    const deleteMutation = useMutation({
        mutationFn: () => equipmentService.remove(id as string),
        onSuccess: async () => {
            await Promise.all([queryClient.invalidateQueries({ queryKey: ["equipments"] }), queryClient.invalidateQueries({ queryKey: ["equipmentReport"] })]);
            showSuccessToast(t("common.deleted"));
            router.back();
        },
        onError: (err) => {
            showErrorToast(extractApiErrorMessage(err));
        },
    });

    const handleDelete = () => {
        Alert.alert(t("actions.delete"), t("equipment.deleteEquipmentConfirm", { name: existingEquipment?.name || "" }), [
            { text: t("common.no"), style: "cancel" },
            { text: t("common.yes"), style: "destructive", onPress: () => deleteMutation.mutate() },
        ]);
    };

    const isReady = !(isEditMode && isLoading);

    return (
        <ScreenWrapper
            scrollable
            contentContainerStyle={styles.container}
            footer={
                isReady ? (
                    <FormStickyFooter
                        isEditMode={isEditMode}
                        onCancel={() => router.back()}
                        onSave={handleSubmit(
                            (values) => saveMutation.mutate(values),
                            (formErrors) => {
                                const firstKey = extractFirstFormError(formErrors);
                                showErrorToast(firstKey ? t(firstKey) : t("validation.equipmentNameRequired"));
                            },
                        )}
                        loading={saveMutation.isPending || deleteMutation.isPending}
                        primaryColor={COLORS.equipmentPrimary}
                    />
                ) : undefined
            }
        >
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
                    <ArrowLeft size={22} color={COLORS.textPrimary} />
                </Pressable>
                <Text style={styles.title}>{isEditMode ? t("equipment.editEquipment") : t("equipment.addEquipment")}</Text>
                {isEditMode ? (
                    <Pressable onPress={handleDelete} style={styles.deleteBtn} hitSlop={8}>
                        <Trash2 size={19} color={COLORS.danger} />
                    </Pressable>
                ) : null}
            </View>

            {!isReady ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={COLORS.equipmentPrimary} />
                </View>
            ) : (
                <AppCard>
                    <Text style={styles.fieldLabel}>{t("equipment.categoryLabel")}</Text>
                    <View style={styles.chipsWrap}>
                        {EQUIPMENT_CATEGORIES_LIST.map((cat) => {
                            const isSelected = selectedCategory === cat;
                            return (
                                <Pressable key={cat} onPress={() => setValue("category", cat, { shouldValidate: true })} style={[styles.chip, isSelected && styles.chipActive]}>
                                    <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>{t(`equipment.categories.${cat}`)}</Text>
                                </Pressable>
                            );
                        })}
                    </View>
                    {errors.category?.message ? <Text style={styles.errorText}>{t(errors.category.message)}</Text> : null}

                    {selectedCategory === EQUIPMENT_CATEGORY.OTHER ? (
                        <View style={styles.otherHintBox}>
                            <Text style={styles.otherHintText}>{t("equipment.otherCategoryHint")}</Text>
                        </View>
                    ) : null}

                    <Controller
                        control={control}
                        name="name"
                        render={({ field: { value, onChange, onBlur } }) => (
                            <AppInput
                                label={t("equipment.nameLabel")}
                                placeholder={selectedCategory === EQUIPMENT_CATEGORY.OTHER ? t("equipment.otherNamePlaceholder") : t("equipment.namePlaceholder")}
                                value={value}
                                onBlur={onBlur}
                                onChangeText={onChange}
                                enableVoice
                                error={errors.name?.message ? t(errors.name.message) : undefined}
                            />
                        )}
                    />

                    <Controller
                        control={control}
                        name="brandModel"
                        render={({ field: { value, onChange, onBlur } }) => (
                            <AppInput label={t("equipment.brandModelLabel")} placeholder={t("equipment.brandModelPlaceholder")} value={value} onBlur={onBlur} onChangeText={onChange} />
                        )}
                    />

                    {isEditMode ? (
                        <View style={styles.statusBlock}>
                            <Text style={styles.fieldLabel}>{t("equipment.statusLabel")}</Text>
                            <View style={styles.statusRow}>
                                {([COMMON_STATUS.ACTIVE, COMMON_STATUS.INACTIVE] as const).map((st) => {
                                    const active = watch("status") === st;
                                    return (
                                        <Pressable key={st} onPress={() => setValue("status", st)} style={[styles.statusPill, active && styles.statusPillActive]}>
                                            <Text style={[styles.statusPillText, active && styles.statusPillTextActive]}>
                                                {st === COMMON_STATUS.ACTIVE ? t("equipment.activeStatus") : t("equipment.inactiveStatus")}
                                            </Text>
                                        </Pressable>
                                    );
                                })}
                            </View>
                        </View>
                    ) : null}

                    <Controller
                        control={control}
                        name="notes"
                        render={({ field: { value, onChange, onBlur } }) => (
                            <AppInput
                                label={t("expenses.notesLabel")}
                                placeholder={t("expenses.notesPlaceholder")}
                                value={value}
                                onBlur={onBlur}
                                onChangeText={onChange}
                                enableVoice
                                multiline
                                numberOfLines={2}
                                containerStyle={styles.lastField}
                            />
                        )}
                    />
                </AppCard>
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
        flex: 1,
        fontSize: FONT_SIZES.xl,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    deleteBtn: {
        width: TOUCH_TARGET.smallHeight,
        height: TOUCH_TARGET.smallHeight,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.dangerTint,
    },
    center: {
        paddingVertical: SPACING.xxl,
        alignItems: "center",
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
    errorText: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.danger,
        marginTop: -SPACING.sm,
        marginBottom: SPACING.md,
    },
    otherHintBox: {
        backgroundColor: COLORS.equipmentPrimaryTint,
        borderWidth: 1,
        borderColor: COLORS.equipmentPrimaryBorder,
        borderRadius: RADIUS.md,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: SPACING.xs + 2,
        marginBottom: SPACING.md,
    },
    otherHintText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "600",
        color: COLORS.equipmentPrimary,
        lineHeight: 18,
    },
    statusBlock: {
        marginBottom: SPACING.md,
    },
    statusRow: {
        flexDirection: "row",
        gap: SPACING.sm,
    },
    statusPill: {
        flex: 1,
        alignItems: "center",
        paddingVertical: 9,
        borderRadius: RADIUS.md,
        borderWidth: 1.5,
        borderColor: COLORS.border,
        backgroundColor: COLORS.background,
    },
    statusPillActive: {
        borderColor: COLORS.equipmentPrimary,
        backgroundColor: COLORS.equipmentPrimaryTint,
    },
    statusPillText: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    statusPillTextActive: {
        color: COLORS.equipmentPrimary,
    },
    lastField: {
        marginBottom: 0,
    },
});
