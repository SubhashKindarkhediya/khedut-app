import { type ComponentRef, type ReactNode, type Ref, useState } from "react";
import { StyleSheet, Text, TextInput, type TextInputProps, View, type ViewStyle } from "react-native";
import { COLORS, FONT_SIZES, RADIUS, SPACING, TOUCH_TARGET } from "../../constants";
import { VoiceMicButton } from "./VoiceMicButton";

interface IAppInputProps extends TextInputProps {
    label: string;
    labelAccessory?: ReactNode;
    error?: string;
    prefixText?: string;
    enableVoice?: boolean;
    containerStyle?: ViewStyle;
    ref?: Ref<ComponentRef<typeof TextInput>>;
}

const NUMERIC_KEYBOARDS = new Set<TextInputProps["keyboardType"]>(["numeric", "decimal-pad", "number-pad", "phone-pad"]);

export const AppInput = ({
    label,
    labelAccessory,
    error,
    prefixText,
    enableVoice,
    containerStyle,
    style,
    onFocus,
    onBlur,
    keyboardType,
    value,
    onChangeText,
    multiline,
    editable,
    secureTextEntry,
    ref,
    ...rest
}: IAppInputProps) => {
    const [isFocused, setIsFocused] = useState(false);

    const isNumericInput = Boolean(keyboardType && NUMERIC_KEYBOARDS.has(keyboardType));
    const shouldShowVoice = enableVoice ?? (!isNumericInput && !secureTextEntry && editable !== false && typeof onChangeText === "function");

    return (
        <View style={[styles.container, containerStyle]}>
            {labelAccessory ? (
                <View style={styles.labelRow}>
                    <Text style={[styles.label, styles.labelInRow]}>{label}</Text>
                    {labelAccessory}
                </View>
            ) : (
                <Text style={styles.label}>{label}</Text>
            )}
            <View style={[styles.inputWrapper, multiline && styles.multilineWrapper, isFocused && styles.focused, Boolean(error) && styles.errorBorder]}>
                {prefixText ? <Text style={styles.prefix}>{prefixText}</Text> : null}
                <TextInput
                    ref={ref}
                    style={[styles.input, multiline && styles.multilineInput, style]}
                    placeholderTextColor={COLORS.textMuted}
                    keyboardType={keyboardType}
                    value={value}
                    onChangeText={onChangeText}
                    multiline={multiline}
                    editable={editable}
                    secureTextEntry={secureTextEntry}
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
                {shouldShowVoice ? (
                    <VoiceMicButton
                        value={typeof value === "string" ? value : ""}
                        onChangeText={onChangeText}
                        onFocusInput={() => setIsFocused(true)}
                        style={[styles.voiceBtn, multiline && styles.multilineVoiceBtn]}
                    />
                ) : null}
            </View>
            {error ? <Text style={styles.errorText}>{error}</Text> : null}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        marginBottom: SPACING.md,
    },
    labelRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: SPACING.xs,
        marginBottom: SPACING.xs,
    },
    label: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "600",
        color: COLORS.textPrimary,
        marginBottom: SPACING.xs,
    },
    labelInRow: {
        marginBottom: 0,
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
    multilineWrapper: {
        alignItems: "flex-start",
        paddingVertical: SPACING.xs,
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
    multilineInput: {
        textAlignVertical: "top",
        minHeight: 64,
    },
    voiceBtn: {
        marginLeft: SPACING.xs,
    },
    multilineVoiceBtn: {
        marginTop: SPACING.xs,
    },
    errorText: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.danger,
        marginTop: SPACING.xs,
        fontWeight: "500",
    },
});
