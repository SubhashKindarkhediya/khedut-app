import { type ReactNode, useEffect, useRef, useState } from "react";
import { Dimensions, Keyboard, KeyboardAvoidingView, type LayoutChangeEvent, Modal, Platform, Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { COLORS, RADIUS, SPACING } from "../../constants";
import { useKeyboardVisible } from "../../utils";
import { AppToastBanner } from "./AppToast";

export interface IBottomSheetModalProps {
    visible: boolean;
    onClose: () => void;
    children: ReactNode;
    animationType?: "slide" | "fade" | "none";
    showToastBanner?: boolean;
    showDragHandle?: boolean;
    maxHeightPct?: `${number}%`;
    contentStyle?: StyleProp<ViewStyle>;
}

/**
 * Shared bottom-sheet modal with adaptive Android + iOS keyboard avoidance.
 * - iOS: uses KeyboardAvoidingView behavior="padding".
 * - Android: measures the Modal Dialog backdrop height to detect whether the OS
 *   already resized the Dialog (SOFT_INPUT_ADJUST_RESIZE) or kept it full-screen
 *   (edge-to-edge on Android 15+), adding only the exact missing bottom padding
 *   so sticky footers sit flush above the keyboard with zero gap or double-shrink.
 */
export const BottomSheetModal = ({
    visible,
    onClose,
    children,
    animationType = "slide",
    showToastBanner = false,
    showDragHandle = true,
    maxHeightPct = "90%",
    contentStyle,
}: IBottomSheetModalProps) => {
    const insets = useSafeAreaInsets();
    const isKeyboardOpen = useKeyboardVisible(visible);

    const [androidKeyboardHeight, setAndroidKeyboardHeight] = useState(0);
    const [backdropHeight, setBackdropHeight] = useState<number | null>(null);
    const closedBackdropHeightRef = useRef<number | null>(null);

    useEffect(() => {
        if (!visible) {
            setAndroidKeyboardHeight(0);
            setBackdropHeight(null);
            closedBackdropHeightRef.current = null;
            return;
        }
        if (Platform.OS !== "android") {
            return;
        }

        const showSub = Keyboard.addListener("keyboardDidShow", (event) => {
            setAndroidKeyboardHeight(event.endCoordinates?.height || 0);
        });
        const hideSub = Keyboard.addListener("keyboardDidHide", () => {
            setAndroidKeyboardHeight(0);
        });

        return () => {
            showSub.remove();
            hideSub.remove();
        };
    }, [visible]);

    const handleBackdropLayout = (event: LayoutChangeEvent) => {
        if (Platform.OS !== "android") {
            return;
        }
        const nextHeight = event.nativeEvent.layout.height;
        setBackdropHeight(nextHeight);
        if (androidKeyboardHeight === 0 && !isKeyboardOpen) {
            closedBackdropHeightRef.current = nextHeight;
        }
    };

    const closedHeight = closedBackdropHeightRef.current ?? backdropHeight;
    const isEdgeToEdgeDialog = Platform.OS === "android" && closedHeight != null && Dimensions.get("screen").height - closedHeight < 8;
    const osShrunk = Platform.OS === "android" && closedHeight != null && backdropHeight != null ? Math.max(0, closedHeight - backdropHeight) : 0;
    const rawKeyboardOverlap = Platform.OS === "android" && androidKeyboardHeight > 0 ? androidKeyboardHeight + (isEdgeToEdgeDialog ? insets.bottom : 0) : 0;
    const androidKeyboardPad = Math.max(0, rawKeyboardOverlap - osShrunk);

    return (
        <Modal visible={visible} transparent animationType={animationType} onRequestClose={onClose}>
            <KeyboardAvoidingView
                behavior="padding"
                enabled={Platform.OS === "ios"}
                onLayout={handleBackdropLayout}
                style={[
                    styles.backdrop,
                    Platform.OS === "android" && {
                        paddingTop: isEdgeToEdgeDialog ? insets.top : 0,
                        paddingBottom: androidKeyboardPad,
                    },
                ]}
            >
                <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

                <View
                    style={[
                        styles.sheet,
                        {
                            maxHeight: isKeyboardOpen ? (isEdgeToEdgeDialog ? "100%" : "96%") : maxHeightPct,
                            paddingBottom: isKeyboardOpen ? 0 : Math.max(insets.bottom, SPACING.md),
                        },
                        contentStyle,
                    ]}
                >
                    {showDragHandle && !isKeyboardOpen ? <View style={styles.dragHandle} /> : null}
                    {children}
                </View>

                {showToastBanner ? <AppToastBanner /> : null}
            </KeyboardAvoidingView>
        </Modal>
    );
};

const styles = StyleSheet.create({
    backdrop: {
        flex: 1,
        backgroundColor: "rgba(0, 0, 0, 0.45)",
        justifyContent: "flex-end",
    },
    sheet: {
        backgroundColor: COLORS.surface,
        borderTopLeftRadius: RADIUS.xl,
        borderTopRightRadius: RADIUS.xl,
        paddingTop: SPACING.md,
        paddingHorizontal: SPACING.xl,
    },
    dragHandle: {
        width: 40,
        height: 4,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.border,
        alignSelf: "center",
        marginBottom: SPACING.sm,
    },
});
