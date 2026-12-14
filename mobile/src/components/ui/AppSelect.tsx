import { Check, ChevronDown, X } from "lucide-react-native";
import { useState } from "react";
import { FlatList, Modal, Pressable, StyleSheet, Text, View, type ViewStyle } from "react-native";
import { COLORS, FONT_SIZES, RADIUS, SPACING, TOUCH_TARGET } from "../../constants";

export interface ISelectOption {
    label: string;
    value: string;
    badge?: string;
}

interface IAppSelectProps {
    label: string;
    value: string;
    options: ISelectOption[];
    onChange: (value: string) => void;
    placeholder?: string;
    modalTitle?: string;
    error?: string;
    containerStyle?: ViewStyle;
}

export const AppSelect = ({ label, value, options, onChange, placeholder, modalTitle, error, containerStyle }: IAppSelectProps) => {
    const [visible, setVisible] = useState(false);

    const selectedOption = options.find((opt) => opt.value === value);

    return (
        <View style={[styles.container, containerStyle]}>
            <Text style={styles.label}>{label}</Text>
            <Pressable onPress={() => setVisible(true)} style={[styles.trigger, Boolean(error) && styles.errorBorder]}>
                <View style={styles.triggerTextWrap}>
                    <Text style={[styles.triggerText, !selectedOption && styles.placeholderText]}>{selectedOption?.label || placeholder || "-"}</Text>
                    {selectedOption?.badge ? (
                        <View style={styles.badge}>
                            <Text style={styles.badgeText}>{selectedOption.badge}</Text>
                        </View>
                    ) : null}
                </View>
                <ChevronDown size={20} color={COLORS.textSecondary} />
            </Pressable>
            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <Modal visible={visible} transparent animationType="fade" onRequestClose={() => setVisible(false)}>
                <Pressable style={styles.backdrop} onPress={() => setVisible(false)}>
                    <Pressable style={styles.sheet} onPress={() => undefined}>
                        <View style={styles.sheetHeader}>
                            <Text style={styles.sheetTitle}>{modalTitle || label}</Text>
                            <Pressable onPress={() => setVisible(false)} hitSlop={8}>
                                <X size={22} color={COLORS.textSecondary} />
                            </Pressable>
                        </View>

                        <FlatList
                            data={options}
                            keyExtractor={(item) => item.value}
                            renderItem={({ item }) => {
                                const isSelected = item.value === value;
                                return (
                                    <Pressable
                                        onPress={() => {
                                            onChange(item.value);
                                            setVisible(false);
                                        }}
                                        style={[styles.optionRow, isSelected && styles.optionRowSelected]}
                                    >
                                        <View style={styles.optionLeft}>
                                            <Text style={[styles.optionLabel, isSelected && styles.optionLabelSelected]}>{item.label}</Text>
                                            {item.badge ? (
                                                <View style={styles.badge}>
                                                    <Text style={styles.badgeText}>{item.badge}</Text>
                                                </View>
                                            ) : null}
                                        </View>
                                        {isSelected ? <Check size={20} color={COLORS.primary} /> : null}
                                    </Pressable>
                                );
                            }}
                        />
                    </Pressable>
                </Pressable>
            </Modal>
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
    trigger: {
        minHeight: TOUCH_TARGET.minHeight,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        backgroundColor: COLORS.surface,
        borderWidth: 1.5,
        borderColor: COLORS.border,
        borderRadius: RADIUS.md,
        paddingHorizontal: SPACING.md,
    },
    errorBorder: {
        borderColor: COLORS.danger,
    },
    triggerTextWrap: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
        flex: 1,
    },
    triggerText: {
        fontSize: FONT_SIZES.md,
        fontWeight: "600",
        color: COLORS.textPrimary,
    },
    placeholderText: {
        color: COLORS.textMuted,
        fontWeight: "400",
    },
    badge: {
        backgroundColor: COLORS.primaryTint,
        paddingHorizontal: SPACING.sm,
        paddingVertical: 2,
        borderRadius: RADIUS.pill,
    },
    badgeText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.primary,
    },
    errorText: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.danger,
        marginTop: SPACING.xs,
    },
    backdrop: {
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.45)",
        justifyContent: "center",
        padding: SPACING.lg,
    },
    sheet: {
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.lg,
        padding: SPACING.lg,
        maxHeight: "70%",
    },
    sheetHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingBottom: SPACING.md,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.border,
        marginBottom: SPACING.sm,
    },
    sheetTitle: {
        fontSize: FONT_SIZES.lg,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    optionRow: {
        minHeight: TOUCH_TARGET.minHeight,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: SPACING.md,
        borderRadius: RADIUS.md,
        marginVertical: 2,
    },
    optionRowSelected: {
        backgroundColor: COLORS.primaryTint,
    },
    optionLeft: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
    },
    optionLabel: {
        fontSize: FONT_SIZES.md,
        fontWeight: "600",
        color: COLORS.textPrimary,
    },
    optionLabelSelected: {
        color: COLORS.primary,
        fontWeight: "700",
    },
});
