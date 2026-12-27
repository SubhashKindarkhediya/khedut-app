import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import { Camera, Image as ImageIcon, MapPin, Trash2, User, X } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppButton, AppInput, AppToastBanner } from "@/components/ui";
import { resolveServerFileUrl } from "@/configs/env";
import { COLORS, FONT_SIZES, RADIUS, SPACING } from "@/constants";
import { authService, locationService, uploadService } from "@/services";
import { showErrorToast, showSuccessToast, useAppStore, useAuthStore } from "@/store";
import type { IPincodeOffice } from "@/types";
import { extractApiErrorMessage, useKeyboardVisible } from "@/utils";
import { profileEditSchema, type TProfileEditFormValues } from "@/validations";

interface IEditProfileModalProps {
    visible: boolean;
    onClose: () => void;
}

export const EditProfileModal = ({ visible, onClose }: IEditProfileModalProps) => {
    const { t } = useTranslation();
    const insets = useSafeAreaInsets();
    const isKeyboardOpen = useKeyboardVisible(visible);
    const queryClient = useQueryClient();
    const user = useAuthStore((state) => state.user);
    const updateUser = useAuthStore((state) => state.updateUser);
    const language = useAppStore((state) => state.language);

    const [profileImagePath, setProfileImagePath] = useState<string | null>(null);
    const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
    const [pincodeStatus, setPincodeStatus] = useState<"idle" | "loading" | "found" | "error">("idle");
    const [villageSuggestions, setVillageSuggestions] = useState<IPincodeOffice[]>([]);
    const initialPincodeRef = useRef("");

    const {
        control,
        handleSubmit,
        reset,
        setValue,
        watch,
        formState: { errors },
    } = useForm<TProfileEditFormValues>({
        resolver: zodResolver(profileEditSchema),
        defaultValues: {
            name: "",
            pincode: "",
            village: "",
            taluka: "",
            district: "",
            state: "Gujarat",
        },
    });

    useEffect(() => {
        if (!visible) {
            return;
        }
        const savedPincode = user?.pincode || "";
        initialPincodeRef.current = savedPincode;
        setProfileImagePath(user?.profileImage ?? null);
        setPincodeStatus("idle");
        setVillageSuggestions([]);
        reset({
            name: user?.name || "",
            pincode: savedPincode,
            village: user?.village || "",
            taluka: user?.taluka || "",
            district: user?.district || "",
            state: user?.state || "Gujarat",
        });
    }, [visible, user, reset]);

    const pincodeValue = watch("pincode");
    const selectedVillage = watch("village");

    useEffect(() => {
        if (!visible) {
            return;
        }
        if (pincodeValue?.length !== 6) {
            setPincodeStatus("idle");
            setVillageSuggestions([]);
            return;
        }
        if (pincodeValue === initialPincodeRef.current) {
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
    }, [visible, pincodeValue, setValue]);

    const handlePickPhoto = async (sourceType: "camera" | "gallery") => {
        try {
            if (sourceType === "camera") {
                const perm = await ImagePicker.requestCameraPermissionsAsync();
                if (!perm.granted) {
                    showErrorToast(t("expenses.cameraPermissionDenied"), t("expenses.permissionDeniedTitle"));
                    return;
                }
            } else {
                const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
                if (!perm.granted) {
                    showErrorToast(t("expenses.galleryPermissionDenied"), t("expenses.permissionDeniedTitle"));
                    return;
                }
            }

            const result =
                sourceType === "camera"
                    ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.75, allowsEditing: true, aspect: [1, 1] })
                    : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.75, allowsEditing: true, aspect: [1, 1] });

            if (result.canceled || !result.assets?.[0]) {
                return;
            }

            const asset = result.assets[0];
            setIsUploadingPhoto(true);
            const uploaded = await uploadService.uploadImage({
                uri: asset.uri,
                mimeType: asset.mimeType,
                fileName: asset.fileName,
            });
            setProfileImagePath(uploaded.url);
        } catch (err) {
            showErrorToast(extractApiErrorMessage(err));
        } finally {
            setIsUploadingPhoto(false);
        }
    };

    const saveMutation = useMutation({
        mutationFn: async (values: TProfileEditFormValues) => {
            if (!user?.id) {
                throw new Error("User session missing");
            }
            return authService.updateProfile(user.id, {
                name: values.name.trim(),
                language,
                pincode: values.pincode.trim() || null,
                village: values.village.trim() || null,
                taluka: values.taluka.trim() || null,
                district: values.district.trim() || null,
                state: values.state.trim() || null,
                profileImage: profileImagePath,
                isProfileComplete: true,
            });
        },
        onSuccess: async (updatedUser) => {
            if (updatedUser) {
                updateUser(updatedUser);
            }
            await queryClient.invalidateQueries({ queryKey: ["contacts"] });
            onClose();
            showSuccessToast(t("profile.saveSuccess"));
        },
        onError: (err) => {
            showErrorToast(extractApiErrorMessage(err));
        },
    });

    const resolvedPhotoUrl = resolveServerFileUrl(profileImagePath);

    return (
        <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.backdrop}>
                <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
                <View style={[styles.sheet, isKeyboardOpen && [styles.sheetFullScreen, { paddingTop: Math.max(insets.top, SPACING.sm) }]]}>
                    {!isKeyboardOpen ? <View style={styles.dragHandle} /> : null}
                    <View style={styles.header}>
                        <Text style={styles.title}>{t("profile.editTitle")}</Text>
                        <Pressable onPress={onClose} hitSlop={8} style={styles.closeBtn}>
                            <X size={18} color={COLORS.textSecondary} />
                        </Pressable>
                    </View>

                    <ScrollView
                        style={[styles.scrollArea, isKeyboardOpen && styles.scrollAreaFull]}
                        contentContainerStyle={styles.scrollContent}
                        keyboardShouldPersistTaps="handled"
                        showsVerticalScrollIndicator={false}
                    >
                        {/* Profile Photo Section */}
                        <View style={styles.photoSection}>
                            <View style={styles.avatarPreview}>
                                {resolvedPhotoUrl ? <Image source={{ uri: resolvedPhotoUrl }} style={styles.avatarImg} resizeMode="cover" /> : <User size={30} color={COLORS.primary} />}
                            </View>

                            <View style={styles.photoActionsCol}>
                                <Text style={styles.photoLabel}>{t("profile.photoLabel")}</Text>
                                {isUploadingPhoto ? (
                                    <View style={styles.uploadingRow}>
                                        <ActivityIndicator size="small" color={COLORS.primary} />
                                        <Text style={styles.uploadingText}>{t("profile.uploadingPhoto")}</Text>
                                    </View>
                                ) : (
                                    <View style={styles.photoBtnsRow}>
                                        <Pressable onPress={() => void handlePickPhoto("camera")} style={styles.photoPill}>
                                            <Camera size={14} color={COLORS.primary} />
                                            <Text style={styles.photoPillText}>{t("profile.cameraBtn")}</Text>
                                        </Pressable>
                                        <Pressable onPress={() => void handlePickPhoto("gallery")} style={styles.photoPill}>
                                            <ImageIcon size={14} color={COLORS.primary} />
                                            <Text style={styles.photoPillText}>{t("profile.galleryBtn")}</Text>
                                        </Pressable>
                                        {profileImagePath ? (
                                            <Pressable
                                                onPress={() => {
                                                    Alert.alert(t("profile.removePhoto"), t("profile.removePhotoConfirm"), [
                                                        { text: t("common.no"), style: "cancel" },
                                                        { text: t("common.yes"), style: "destructive", onPress: () => setProfileImagePath(null) },
                                                    ]);
                                                }}
                                                style={styles.removePill}
                                            >
                                                <Trash2 size={14} color={COLORS.danger} />
                                                <Text style={styles.removePillText}>{t("profile.removePhoto")}</Text>
                                            </Pressable>
                                        ) : null}
                                    </View>
                                )}
                            </View>
                        </View>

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
                                <AppInput
                                    label={t("profileSetup.stateLabel")}
                                    placeholder={t("profileSetup.statePlaceholder")}
                                    value={value}
                                    onBlur={onBlur}
                                    onChangeText={onChange}
                                    containerStyle={styles.lastField}
                                />
                            )}
                        />
                    </ScrollView>

                    <View style={styles.footer}>
                        <AppButton title={t("common.cancel")} variant="outline" onPress={onClose} style={styles.footerBtn} />
                        <AppButton title={t("common.save")} onPress={handleSubmit((values) => saveMutation.mutate(values))} loading={saveMutation.isPending} style={styles.footerBtn} />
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
        justifyContent: "flex-end",
    },
    sheet: {
        backgroundColor: COLORS.surface,
        borderTopLeftRadius: RADIUS.xl,
        borderTopRightRadius: RADIUS.xl,
        paddingTop: SPACING.sm,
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
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.border,
        alignSelf: "center",
        marginBottom: SPACING.sm,
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: SPACING.lg,
        paddingBottom: SPACING.md,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.surfaceMuted,
    },
    title: {
        fontSize: FONT_SIZES.lg,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    closeBtn: {
        width: 32,
        height: 32,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.surfaceMuted,
        alignItems: "center",
        justifyContent: "center",
    },
    scrollArea: {
        flexShrink: 1,
    },
    scrollAreaFull: {
        flex: 1,
    },
    scrollContent: {
        padding: SPACING.lg,
    },
    photoSection: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.md,
        backgroundColor: COLORS.background,
        borderRadius: RADIUS.md,
        padding: SPACING.md,
        marginBottom: SPACING.md,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    avatarPreview: {
        width: 64,
        height: 64,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.primaryTint,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
    },
    avatarImg: {
        width: "100%",
        height: "100%",
    },
    photoActionsCol: {
        flex: 1,
        gap: SPACING.xs + 2,
    },
    photoLabel: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    uploadingRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.xs,
    },
    uploadingText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "600",
        color: COLORS.primary,
    },
    photoBtnsRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: SPACING.xs,
    },
    photoPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: COLORS.primaryTint,
        borderWidth: 1,
        borderColor: COLORS.primary,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 5,
    },
    photoPillText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.primary,
    },
    removePill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: COLORS.dangerTint,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 5,
    },
    removePillText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.danger,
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
        gap: SPACING.sm,
    },
    col: {
        flex: 1,
    },
    lastField: {
        marginBottom: 0,
    },
    footer: {
        flexDirection: "row",
        gap: SPACING.sm,
        paddingHorizontal: SPACING.lg,
        paddingVertical: SPACING.md,
        borderTopWidth: 1,
        borderTopColor: COLORS.surfaceMuted,
        backgroundColor: COLORS.surface,
    },
    footerBtn: {
        flex: 1,
    },
});
