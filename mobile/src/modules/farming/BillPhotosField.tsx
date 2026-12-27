import * as ImagePicker from "expo-image-picker";
import { Camera, Image as ImageIcon, Trash2 } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { resolveServerFileUrl } from "@/configs/env";
import { COLORS, FONT_SIZES, RADIUS, SPACING, TOUCH_TARGET } from "@/constants";
import { uploadService } from "@/services";
import { showErrorToast } from "@/store";
import { extractApiErrorMessage } from "@/utils";
import { PhotoZoomModal } from "./PhotoZoomModal";

interface IBillPhotosFieldProps {
    label: string;
    urls: string[];
    onChange: (nextUrls: string[]) => void;
    maxPhotos?: number;
    onBeforeLaunchPicker?: () => Promise<void>;
    isUploadingExternal?: boolean;
}

export const BillPhotosField = ({ label, urls, onChange, maxPhotos = 5, onBeforeLaunchPicker, isUploadingExternal = false }: IBillPhotosFieldProps) => {
    const { t } = useTranslation();
    const [isUploadingLocal, setIsUploadingLocal] = useState(false);
    const [zoomIndex, setZoomIndex] = useState<number | null>(null);

    const isBusy = isUploadingLocal || isUploadingExternal;

    const handlePickPhoto = async (sourceType: "camera" | "gallery") => {
        const remainingSlots = maxPhotos - urls.length;
        if (remainingSlots <= 0) {
            showErrorToast(t("expenses.maxPhotosReached"));
            return;
        }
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

            if (onBeforeLaunchPicker) {
                await onBeforeLaunchPicker();
            }

            const result =
                sourceType === "camera"
                    ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.75 })
                    : await ImagePicker.launchImageLibraryAsync({
                          mediaTypes: ["images"],
                          quality: 0.75,
                          allowsMultipleSelection: true,
                          selectionLimit: remainingSlots,
                      });

            if (result.canceled || !result.assets?.length) {
                return;
            }

            setIsUploadingLocal(true);
            const uploadedUrls: string[] = [];
            for (const asset of result.assets.slice(0, remainingSlots)) {
                const uploaded = await uploadService.uploadImage({
                    uri: asset.uri,
                    mimeType: asset.mimeType,
                    fileName: asset.fileName,
                });
                uploadedUrls.push(uploaded.url);
            }
            const nextUrls = [...urls, ...uploadedUrls].slice(0, maxPhotos);
            onChange(nextUrls);
        } catch (error) {
            showErrorToast(extractApiErrorMessage(error));
        } finally {
            setIsUploadingLocal(false);
        }
    };

    const removePhotoAt = (indexToRemove: number) => {
        Alert.alert(t("expenses.removePhoto"), t("expenses.removePhotoConfirm"), [
            { text: t("common.no"), style: "cancel" },
            {
                text: t("common.yes"),
                style: "destructive",
                onPress: () => onChange(urls.filter((_, idx) => idx !== indexToRemove)),
            },
        ]);
    };

    return (
        <View style={styles.container}>
            <Text style={styles.fieldLabel}>{label}</Text>

            {urls.length > 0 ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photoGalleryRow}>
                    {urls.map((photoPath, idx) => (
                        <View key={photoPath} style={styles.photoTile}>
                            <Pressable onPress={() => setZoomIndex(idx)}>
                                <Image source={{ uri: resolveServerFileUrl(photoPath) || undefined }} style={styles.billPreviewImg} resizeMode="cover" />
                            </Pressable>
                            <Pressable onPress={() => removePhotoAt(idx)} style={styles.photoTileRemove} hitSlop={6}>
                                <Trash2 size={13} color={COLORS.textOnPrimary} />
                            </Pressable>
                        </View>
                    ))}
                </ScrollView>
            ) : null}

            {isBusy ? (
                <View style={styles.uploadingRow}>
                    <ActivityIndicator size="small" color={COLORS.primary} />
                    <Text style={styles.uploadingText}>{t("expenses.uploadingPhoto")}</Text>
                </View>
            ) : urls.length < maxPhotos ? (
                <View style={styles.photoActionsRow}>
                    <Pressable onPress={() => void handlePickPhoto("camera")} style={styles.photoPickerBtn}>
                        <Camera size={16} color={COLORS.primary} />
                        <Text style={styles.photoPickerText}>{t("expenses.takePhoto")}</Text>
                    </Pressable>
                    <Pressable onPress={() => void handlePickPhoto("gallery")} style={styles.photoPickerBtn}>
                        <ImageIcon size={16} color={COLORS.primary} />
                        <Text style={styles.photoPickerText}>{t("expenses.pickFromGallery")}</Text>
                    </Pressable>
                </View>
            ) : null}

            <PhotoZoomModal photos={urls} activeIndex={zoomIndex} onChangeIndex={setZoomIndex} />
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        marginTop: SPACING.md,
    },
    fieldLabel: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textPrimary,
        marginBottom: 8,
    },
    photoGalleryRow: {
        flexDirection: "row",
        gap: SPACING.sm,
        paddingVertical: 4,
    },
    photoTile: {
        width: 112,
        height: 112,
        borderRadius: RADIUS.md,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: COLORS.border,
        backgroundColor: COLORS.surfaceMuted,
        position: "relative",
    },
    billPreviewImg: {
        width: "100%",
        height: "100%",
    },
    photoTileRemove: {
        position: "absolute",
        top: 6,
        right: 6,
        width: 26,
        height: 26,
        borderRadius: 13,
        backgroundColor: COLORS.danger,
        alignItems: "center",
        justifyContent: "center",
    },
    photoActionsRow: {
        flexDirection: "row",
        gap: SPACING.sm,
    },
    photoPickerBtn: {
        flex: 1,
        minHeight: TOUCH_TARGET.minHeight,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        borderRadius: RADIUS.md,
        borderWidth: 1,
        borderStyle: "dashed",
        borderColor: COLORS.primary,
        backgroundColor: COLORS.primaryTint,
        paddingHorizontal: SPACING.sm,
    },
    photoPickerText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "800",
        color: COLORS.primary,
    },
    uploadingRow: {
        minHeight: TOUCH_TARGET.minHeight,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: SPACING.sm,
        borderRadius: RADIUS.md,
        backgroundColor: COLORS.surfaceMuted,
    },
    uploadingText: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
});
