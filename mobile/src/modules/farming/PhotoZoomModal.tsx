import { ChevronLeft, ChevronRight, X } from "lucide-react-native";
import { Image, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { resolveServerFileUrl } from "@/configs/env";
import { COLORS, FONT_SIZES } from "@/constants";

interface IPhotoZoomModalProps {
    photos: string[];
    activeIndex: number | null;
    onChangeIndex: (index: number | null) => void;
}

export const PhotoZoomModal = ({ photos, activeIndex, onChangeIndex }: IPhotoZoomModalProps) => {
    if (photos.length === 0 || activeIndex === null) {
        return null;
    }

    const safeIndex = Math.max(0, Math.min(activeIndex, photos.length - 1));

    return (
        <Modal visible transparent animationType="fade" onRequestClose={() => onChangeIndex(null)}>
            <View style={styles.zoomBackdrop}>
                <Pressable onPress={() => onChangeIndex(null)} style={styles.zoomCloseBtn} hitSlop={10}>
                    <X size={24} color={COLORS.textOnPrimary} />
                </Pressable>

                <Image source={{ uri: resolveServerFileUrl(photos[safeIndex]) || undefined }} style={styles.zoomImage} resizeMode="contain" />

                {photos.length > 1 ? (
                    <View style={styles.zoomNavRow}>
                        <Pressable onPress={() => onChangeIndex(safeIndex > 0 ? safeIndex - 1 : photos.length - 1)} style={styles.zoomNavBtn} hitSlop={10}>
                            <ChevronLeft size={22} color={COLORS.textOnPrimary} />
                        </Pressable>
                        <Text style={styles.zoomCounterText}>
                            {safeIndex + 1} / {photos.length}
                        </Text>
                        <Pressable onPress={() => onChangeIndex((safeIndex + 1) % photos.length)} style={styles.zoomNavBtn} hitSlop={10}>
                            <ChevronRight size={22} color={COLORS.textOnPrimary} />
                        </Pressable>
                    </View>
                ) : null}
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    zoomBackdrop: {
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.92)",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
    },
    zoomCloseBtn: {
        position: "absolute",
        top: 50,
        right: 20,
        zIndex: 10,
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: "rgba(255,255,255,0.2)",
        alignItems: "center",
        justifyContent: "center",
    },
    zoomImage: {
        width: "100%",
        height: "75%",
    },
    zoomNavRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 20,
        marginTop: 18,
    },
    zoomNavBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: "rgba(255,255,255,0.2)",
        alignItems: "center",
        justifyContent: "center",
    },
    zoomCounterText: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
        color: COLORS.textOnPrimary,
    },
});
