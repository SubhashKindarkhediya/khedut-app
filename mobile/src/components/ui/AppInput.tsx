import { type ComponentRef, type Ref, useState } from "react";
import { StyleSheet, Text, TextInput, type TextInputProps, View, type ViewStyle } from "react-native";
import { COLORS, FONT_SIZES, RADIUS, SPACING, TOUCH_TARGET } from "../../constants";

interface IAppInputProps extends TextInputProps {
    label: string;
    error?: string;
    prefixText?: string;
    containerStyle?: ViewStyle;
    ref?: Ref<ComponentRef<typeof TextInput>>;
}

export const AppInput = ({ label, error, prefixText, containerStyle, style, onFocus, onBlur, ref, ...rest }: IAppInputProps) => {
    const [isFocused, setIsFocused] = useState(false);

    return (
        <View style={[styles.container, containerStyle]}>
            <Text style={styles.label}>{label}</Text>
            <View style={[styles.inputWrapper, isFocused && styles.focused, Boolean(error) && styles.errorBorder]}>
                {prefixText ? <Text style={styles.prefix}>{prefixText}</Text> : null}
                <TextInput
                    ref={ref}
                    style={[styles.input, style]}
                    placeholderTextColor={COLORS.textMuted}
                    onFocus={(e) => {
                        setIsFocused(true);
                        onFocus?.(e);
                    }}
                    onBlur={(e) => {
                        setIsFocused(false);
                        onBlur?.(e);
                    }}
                    {...rest}
                />
            </View>
            {error ? <Text style={styles.errorText}>{error}</Text> : null}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        marginBottom: SPACING.md,
    },
    label: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "600",
        color: COLORS.textPrimary,
        marginBottom: SPACING.xs,
    },
    inputWrapper: {
        minHeight: TOUCH_TARGET.minHeight,
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: COLORS.surface,
        borderWidth: 1.5,
        borderColor: COLORS.border,
        borderRadius: RADIUS.md,
        paddingHorizontal: SPACING.md,
    },
    focused: {
        borderColor: COLORS.borderFocused,
    },
    errorBorder: {
        borderColor: COLORS.danger,
    },
    prefix: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.textPrimary,
        marginRight: SPACING.sm,
        paddingRight: SPACING.sm,
        borderRightWidth: 1,
        borderRightColor: COLORS.border,
    },
    input: {
        flex: 1,
        fontSize: FONT_SIZES.md,
        color: COLORS.textPrimary,
        paddingVertical: SPACING.sm,
    },
    errorText: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.danger,
        marginTop: SPACING.xs,
        fontWeight: "500",
    },
});
