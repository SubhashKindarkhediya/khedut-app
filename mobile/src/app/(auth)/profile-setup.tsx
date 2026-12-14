import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { router } from "expo-router";
import { MapPin } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { AppButton, AppCard, AppInput, AppSelect, ScreenWrapper } from "@/components/ui";
import { COLORS, FONT_SIZES, RADIUS, ROUTES, SPACING } from "@/constants";
import { authService, farmYearService, locationService } from "@/services";
import { useAppStore, useAuthStore } from "@/store";
import type { IPincodeOffice } from "@/types";
import { extractApiErrorMessage, getFarmYearOptions, getSuggestedFarmYear } from "@/utils";
import { profileSetupSchema, type TProfileSetupFormValues } from "@/validations";

export default function ProfileSetupScreen() {
    const { t } = useTranslation();
    const user = useAuthStore((state) => state.user);
    const updateUser = useAuthStore((state) => state.updateUser);
    const language = useAppStore((state) => state.language);
    const farmYears = useAppStore((state) => state.farmYears);
    const loadFarmYears = useAppStore((state) => state.loadFarmYears);

    const suggestedYear = getSuggestedFarmYear();
    const farmYearOptions = getFarmYearOptions();
    const yearSelectOptions = farmYearOptions.map((option) => ({
        label: option.label,
        value: option.label,
        ...(option.isCurrentDefault ? { badge: t("profileSetup.currentYearTag") } : {}),
    }));
    const [pincodeStatus, setPincodeStatus] = useState<"idle" | "loading" | "found" | "error">("idle");
    const [villageSuggestions, setVillageSuggestions] = useState<IPincodeOffice[]>([]);

    const {
        control,
        handleSubmit,
        setValue,
        watch,
        formState: { errors },
    } = useForm<TProfileSetupFormValues>({
        resolver: zodResolver(profileSetupSchema),
        defaultValues: {
            name: user?.name || "",
            pincode: user?.pincode || "",
            village: user?.village || "",
            taluka: user?.taluka || "",
            district: user?.district || "",
            state: user?.state || "Gujarat",
            createFarmYear: farmYears.length === 0,
            farmYearLabel: suggestedYear.label,
        },
    });

    const pincodeValue = watch("pincode");
    const selectedVillage = watch("village");
    const createFarmYearEnabled = watch("createFarmYear");

    useEffect(() => {
        if (pincodeValue?.length !== 6) {
            setPincodeStatus("idle");
            setVillageSuggestions([]);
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
                    setValue("village", result.villages[0].name);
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
    }, [pincodeValue, setValue]);

    const saveMutation = useMutation({
        mutationFn: async (values: TProfileSetupFormValues) => {
            if (!user?.id) {
                throw new Error("User session missing");
            }

            const updatedUser = await authService.updateProfile(user.id, {
                name: values.name,
                language,
                ...(values.pincode ? { pincode: values.pincode } : {}),
                ...(values.village ? { village: values.village } : {}),
                ...(values.taluka ? { taluka: values.taluka } : {}),
                ...(values.district ? { district: values.district } : {}),
                ...(values.state ? { state: values.state } : {}),
                isProfileComplete: true,
            });

            if (values.createFarmYear && farmYears.length === 0 && values.farmYearLabel.trim()) {
                const matchedYearOption = farmYearOptions.find((option) => option.label === values.farmYearLabel.trim());
                await farmYearService.create({
                    label: values.farmYearLabel.trim(),
                    startDate: matchedYearOption?.startDate || suggestedYear.startDate,
                    isCurrent: true,
                });
                await loadFarmYears();
            }

            return updatedUser;
        },
        onSuccess: (updatedUser) => {
            if (updatedUser) {
                updateUser(updatedUser);
            } else if (user) {
                updateUser({ ...user, isProfileComplete: true });
            }
            router.replace(ROUTES.TABS_HOME);
        },
        onError: (error) => {
            Alert.alert(t("common.error"), extractApiErrorMessage(error));
        },
    });

    const onSubmit = (values: TProfileSetupFormValues) => {
        saveMutation.mutate(values);
    };

    return (
        <ScreenWrapper scrollable contentContainerStyle={styles.container}>
            <View style={styles.header}>
                <Text style={styles.title}>{t("profileSetup.title")}</Text>
                <Text style={styles.subtitle}>{t("profileSetup.subtitle")}</Text>
            </View>

            <AppCard style={styles.card}>
                <Controller
                    control={control}
                    name="name"
                    render={({ field: { onChange, onBlur, value } }) => (
                        <AppInput
                            label={t("profileSetup.nameLabel")}
                            placeholder={t("profileSetup.namePlaceholder")}
                            value={value}
                            onBlur={onBlur}
                            onChangeText={onChange}
                            error={errors.name?.message ? t(errors.name.message) : undefined}
                        />
                    )}
                />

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
                        <MapPin size={16} color={COLORS.success} />
                        <Text style={[styles.pincodeText, styles.pincodeSuccess]}>{t("profileSetup.pincodeLookupSuccess")}</Text>
                    </View>
                ) : null}

                {pincodeStatus === "error" ? <Text style={styles.pincodeError}>{t("profileSetup.pincodeLookupFailed")}</Text> : null}

                {villageSuggestions.length > 0 ? (
                    <View style={styles.villagesContainer}>
                        <Text style={styles.villagesLabel}>{t("profileSetup.villagesFoundCount", { count: villageSuggestions.length })}</Text>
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
                    name="state"
                    render={({ field: { onChange, onBlur, value } }) => (
                        <AppInput label={t("profileSetup.stateLabel")} placeholder={t("profileSetup.statePlaceholder")} value={value} onBlur={onBlur} onChangeText={onChange} />
                    )}
                />
            </AppCard>

            {farmYears.length === 0 ? (
                <AppCard style={styles.card}>
                    <View style={styles.switchHeader}>
                        <View style={styles.switchCopy}>
                            <Text style={styles.sectionTitle}>{t("profileSetup.farmYearSectionTitle")}</Text>
                            <Text style={styles.sectionHint}>{t("profileSetup.farmYearHint")}</Text>
                        </View>
                        <Controller
                            control={control}
                            name="createFarmYear"
                            render={({ field: { onChange, value } }) => (
                                <Switch value={value} onValueChange={onChange} trackColor={{ true: COLORS.primaryLight, false: COLORS.border }} thumbColor={COLORS.surface} />
                            )}
                        />
                    </View>

                    {createFarmYearEnabled ? (
                        <Controller
                            control={control}
                            name="farmYearLabel"
                            render={({ field: { onChange, value } }) => (
                                <AppSelect label={t("profileSetup.farmYearLabel")} value={value} options={yearSelectOptions} onChange={onChange} modalTitle={t("profileSetup.farmYearLabel")} />
                            )}
                        />
                    ) : null}
                </AppCard>
            ) : null}

            <AppButton title={t("profileSetup.saveAndStart")} onPress={handleSubmit(onSubmit)} loading={saveMutation.isPending} style={styles.saveBtn} />
        </ScreenWrapper>
    );
}

const styles = StyleSheet.create({
    container: {
        paddingTop: SPACING.lg,
        paddingBottom: SPACING.xxl,
    },
    header: {
        marginBottom: SPACING.lg,
    },
    title: {
        fontSize: FONT_SIZES.xl,
        fontWeight: "800",
        color: COLORS.primary,
        marginBottom: SPACING.xs,
    },
    subtitle: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.textSecondary,
    },
    card: {
        marginBottom: SPACING.lg,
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
    pincodeError: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.warning,
        marginBottom: SPACING.md,
        marginTop: -SPACING.xs,
    },
    villagesContainer: {
        marginBottom: SPACING.md,
    },
    villagesLabel: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "600",
        color: COLORS.textSecondary,
        marginBottom: SPACING.xs,
    },
    chipsRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: SPACING.xs,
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
    twoCols: {
        flexDirection: "row",
        gap: SPACING.md,
    },
    col: {
        flex: 1,
    },
    switchHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: SPACING.md,
        marginBottom: SPACING.md,
    },
    switchCopy: {
        flex: 1,
    },
    sectionTitle: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    sectionHint: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        marginTop: 2,
    },
    saveBtn: {
        marginTop: SPACING.xs,
    },
});
