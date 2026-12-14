import { type ComponentRef, useRef, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { COLORS, FONT_SIZES, RADIUS, SPACING } from "../../constants";

interface IOtpBoxInputProps {
    label?: string;
    value: string;
    onChangeText: (value: string) => void;
    length?: number;
    error?: string;
}

const BOX_SLOTS = [0, 1, 2, 3, 4, 5] as const;

/**
 * 6-box OTP input backed by a single overlay TextInput so typing, backspace,
 * native long-press paste anywhere, and SMS autofill work seamlessly.
 */
export const OtpBoxInput = ({ label, value, onChangeText, length = 6, error }: IOtpBoxInputProps) => {
    const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
    const [isFocused, setIsFocused] = useState(false);

    const activeSlot = Math.min(value.length, length - 1);

    return (
        <View style={styles.container}>
            {label ? <Text style={styles.label}>{label}</Text> : null}

            <View style={styles.boxesWrapper}>
                <View style={styles.boxesRow} pointerEvents="none">
                    {BOX_SLOTS.slice(0, length).map((slotIndex) => {
                        const digit = value[slotIndex] || "";
                        const isCurrent = isFocused && slotIndex === activeSlot;
                        const isFilled = digit.length > 0;

                        return (
                            <View key={slotIndex} style={[styles.box, isFilled && styles.boxFilled, isCurrent && styles.boxFocused, Boolean(error) && styles.boxError]}>
                                <Text style={styles.digitText}>{digit || (isCurrent ? "|" : "")}</Text>
                            </View>
                        );
                    })}
                </View>

                <TextInput
                    ref={inputRef}
                    value={value}
                    onChangeText={(text) => onChangeText(text.replace(/[^0-9]/g, "").slice(0, length))}
                    keyboardType="number-pad"
                    textContentType="oneTimeCode"
                    autoComplete="sms-otp"
                    maxLength={length}
                    caretHidden
                    autoFocus
                    onFocus={() => setIsFocused(true)}
                    onBlur={() => setIsFocused(false)}
                    style={styles.hiddenOverlayInput}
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
        marginBottom: SPACING.sm,
    },
    boxesWrapper: {
        position: "relative",
        height: 56,
    },
    boxesRow: {
        flexDirection: "row",
        gap: SPACING.sm,
        height: "100%",
    },
    box: {
        flex: 1,
        borderRadius: RADIUS.md,
        borderWidth: 1.5,
        borderColor: COLORS.border,
        backgroundColor: COLORS.surface,
        alignItems: "center",
        justifyContent: "center",
    },
    boxFilled: {
        borderColor: COLORS.primaryLight,
        backgroundColor: COLORS.primaryTint,
    },
    boxFocused: {
        borderColor: COLORS.primary,
        borderWidth: 2,
    },
    boxError: {
        borderColor: COLORS.danger,
    },
    digitText: {
        fontSize: FONT_SIZES.xl,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    hiddenOverlayInput: {
        position: "absolute",
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        opacity: 0.01,
        fontSize: 20,
    },
    errorText: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.danger,
        marginTop: SPACING.xs,
        fontWeight: "500",
    },
});
