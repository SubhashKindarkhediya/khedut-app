import type { ReactNode } from "react";
import { ActivityIndicator, StyleSheet, Text, type ViewStyle } from "react-native";
import { COLORS, FONT_SIZES, RADIUS, SPACING, TOUCH_TARGET } from "../../constants";
import { ScalePressable } from "./ScalePressable";

type TButtonVariant = "primary" | "secondary" | "outline" | "danger";

interface IAppButtonProps {
    title: string;
    onPress: () => void;
    variant?: TButtonVariant;
    loading?: boolean;
    disabled?: boolean;
    icon?: ReactNode;
    primaryColor?: string;
    style?: ViewStyle;
}

export const AppButton = ({ title, onPress, variant = "primary", loading = false, disabled = false, icon, primaryColor, style }: IAppButtonProps) => {
    const isDisabled = disabled || loading;
    const activePrimary = primaryColor || COLORS.primary;

    return (
        <ScalePressable
            onPress={onPress}
            disabled={isDisabled}
            activeScale={0.97}
            style={style}
            contentStyle={[
                styles.base,
                variant === "primary" && [styles.primary, primaryColor ? { backgroundColor: activePrimary } : undefined],
                variant === "secondary" && styles.secondary,
                variant === "outline" && [styles.outline, primaryColor ? { borderColor: activePrimary } : undefined],
                variant === "danger" && styles.danger,
                isDisabled && styles.disabled,
            ]}
        >
            {loading ? (
                <ActivityIndicator size="small" color={variant === "outline" ? activePrimary : COLORS.textOnPrimary} />
            ) : (
                <>
                    {icon}
                    <Text style={[styles.text, variant === "outline" && [styles.outlineText, primaryColor ? { color: activePrimary } : undefined], variant === "secondary" && styles.secondaryText]}>
                        {title}
                    </Text>
                </>
            )}
        </ScalePressable>
    );
};

const styles = StyleSheet.create({
    base: {
        minHeight: TOUCH_TARGET.minHeight,
        borderRadius: RADIUS.md,
        paddingHorizontal: SPACING.lg,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: SPACING.sm,
    },
    primary: {
        backgroundColor: COLORS.primary,
    },
    secondary: {
        backgroundColor: COLORS.accentTint,
        borderWidth: 1,
        borderColor: COLORS.accent,
    },
    outline: {
        backgroundColor: COLORS.surface,
        borderWidth: 1.5,
        borderColor: COLORS.primary,
    },
    danger: {
        backgroundColor: COLORS.danger,
    },
    disabled: {
        opacity: 0.55,
    },
    text: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.textOnPrimary,
    },
    outlineText: {
        color: COLORS.primary,
    },
    secondaryText: {
        color: COLORS.textPrimary,
    },
});
