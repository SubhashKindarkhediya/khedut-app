import { AlertCircle, CheckCircle2, Info, X } from "lucide-react-native";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { COLORS, FONT_SIZES, RADIUS, SPACING } from "../../constants";
import { useToastStore } from "../../store/useToastStore";

export const AppToastBanner = () => {
    const { t } = useTranslation();
    const insets = useSafeAreaInsets();
    const visible = useToastStore((state) => state.visible);
    const type = useToastStore((state) => state.type);
    const title = useToastStore((state) => state.title);
    const message = useToastStore((state) => state.message);
    const id = useToastStore((state) => state.id);
    const hideToast = useToastStore((state) => state.hideToast);

    const translateY = useRef(new Animated.Value(-90)).current;
    const opacity = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        if (visible && id > 0) {
            translateY.setValue(-28);
            opacity.setValue(0);
            Animated.parallel([
                Animated.spring(translateY, {
                    toValue: 0,
                    useNativeDriver: true,
                    speed: 22,
                    bounciness: 6,
                }),
                Animated.timing(opacity, {
                    toValue: 1,
                    duration: 180,
                    useNativeDriver: true,
                }),
            ]).start();
        }
    }, [visible, id, translateY, opacity]);

    if (!visible || !message) {
        return null;
    }

    const isSuccess = type === "success";
    const isError = type === "error";

    const palette = isSuccess
        ? {
              bg: "#ECFDF5",
              border: COLORS.success,
              iconBg: COLORS.successTint,
              text: "#065F46",
              iconColor: COLORS.success,
              defaultTitle: t("common.success"),
          }
        : isError
          ? {
                bg: "#FEF2F2",
                border: COLORS.danger,
                iconBg: COLORS.dangerTint,
                text: "#991B1B",
                iconColor: COLORS.danger,
                defaultTitle: t("common.error"),
            }
          : {
                bg: COLORS.infoBlueTint,
                border: COLORS.infoBlue,
                iconBg: "#DBEAFE",
                text: "#1E40AF",
                iconColor: COLORS.infoBlue,
                defaultTitle: t("common.appName"),
            };

    const resolvedTitle = title || palette.defaultTitle;

    return (
        <View pointerEvents="box-none" style={[styles.portal, { top: Math.max(insets.top, 12) + 8 }]}>
            <Animated.View
                style={[
                    styles.toastCard,
                    {
                        backgroundColor: palette.bg,
                        borderColor: palette.border,
                        transform: [{ translateY }],
                        opacity,
                    },
                ]}
            >
                <View style={[styles.iconWrap, { backgroundColor: palette.iconBg }]}>
                    {isSuccess ? <CheckCircle2 size={20} color={palette.iconColor} /> : isError ? <AlertCircle size={20} color={palette.iconColor} /> : <Info size={20} color={palette.iconColor} />}
                </View>

                <View style={styles.textCol}>
                    <Text style={[styles.title, { color: palette.text }]} numberOfLines={1}>
                        {resolvedTitle}
                    </Text>
                    <Text style={[styles.message, { color: COLORS.textPrimary }]} numberOfLines={3}>
                        {message}
                    </Text>
                </View>

                <Pressable onPress={hideToast} hitSlop={10} style={styles.closeBtn}>
                    <X size={16} color={COLORS.textSecondary} />
                </Pressable>
            </Animated.View>
        </View>
    );
};

const styles = StyleSheet.create({
    portal: {
        position: "absolute",
        left: SPACING.md,
        right: SPACING.md,
        zIndex: 9999,
        elevation: 16,
    },
    toastCard: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
        borderRadius: RADIUS.lg,
        borderWidth: 1.5,
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.sm + 4,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.14,
        shadowRadius: 12,
        elevation: 10,
    },
    iconWrap: {
        width: 34,
        height: 34,
        borderRadius: RADIUS.pill,
        alignItems: "center",
        justifyContent: "center",
    },
    textCol: {
        flex: 1,
        gap: 2,
    },
    title: {
        fontSize: FONT_SIZES.xs + 1,
        fontWeight: "800",
    },
    message: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "600",
        lineHeight: 19,
    },
    closeBtn: {
        padding: 4,
    },
});
