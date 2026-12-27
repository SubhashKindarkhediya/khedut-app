import { ChevronDown, ChevronRight, Search, UserPlus, X } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { COLORS, FONT_SIZES, RADIUS, SPACING, TOUCH_TARGET } from "../../constants";
import { useKeyboardVisible } from "../../utils";
import { VoiceMicButton } from "./VoiceMicButton";

export interface ISelectOption {
    label: string;
    value: string;
    subtitle?: string;
    badge?: string;
    isAction?: boolean;
    isMuted?: boolean;
}

interface IAppSelectProps {
    label: string;
    value: string;
    options: ISelectOption[];
    onChange: (value: string) => void;
    placeholder?: string;
    modalTitle?: string;
    searchable?: boolean;
    searchPlaceholder?: string;
    error?: string;
    containerStyle?: ViewStyle;
}

export const AppSelect = ({ label, value, options, onChange, placeholder, modalTitle, searchable, searchPlaceholder, error, containerStyle }: IAppSelectProps) => {
    const { t } = useTranslation();
    const insets = useSafeAreaInsets();
    const [visible, setVisible] = useState(false);
    const [searchText, setSearchText] = useState("");
    const isKeyboardOpen = useKeyboardVisible(visible);

    const selectedOption = options.find((opt) => opt.value === value);
    const showSearch = searchable ?? options.length > 6;

    useEffect(() => {
        if (!visible) {
            setSearchText("");
        }
    }, [visible]);

    const filteredOptions = useMemo(() => {
        const q = searchText.trim().toLowerCase();
        if (!showSearch || !q) {
            return options;
        }
        return options.filter((opt) => {
            if (opt.isAction) {
                return true;
            }
            const labelMatch = opt.label.toLowerCase().includes(q);
            const subMatch = opt.subtitle ? opt.subtitle.toLowerCase().includes(q) : false;
            const badgeMatch = opt.badge ? opt.badge.toLowerCase().includes(q) : false;
            return labelMatch || subMatch || badgeMatch;
        });
    }, [options, searchText, showSearch]);

    const triggerSummary = selectedOption?.subtitle ? `${selectedOption.label} (${selectedOption.subtitle})` : selectedOption?.label || placeholder || "-";

    return (
        <View style={[styles.container, containerStyle]}>
            <Text style={styles.label}>{label}</Text>
            <Pressable onPress={() => setVisible(true)} style={[styles.trigger, Boolean(error) && styles.errorBorder]}>
                <View style={styles.triggerTextWrap}>
                    <Text style={[styles.triggerText, !selectedOption && styles.placeholderText]} numberOfLines={1}>
                        {triggerSummary}
                    </Text>
                    {selectedOption?.badge ? (
                        <View style={styles.badge}>
                            <Text style={styles.badgeText}>{selectedOption.badge}</Text>
                        </View>
                    ) : null}
                </View>
                <ChevronDown size={20} color={COLORS.textSecondary} />
            </Pressable>
            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <Modal visible={visible} transparent animationType="slide" onRequestClose={() => setVisible(false)}>
                <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.backdrop}>
                    <Pressable style={StyleSheet.absoluteFill} onPress={() => setVisible(false)} />
                    <View style={[styles.sheet, isKeyboardOpen && [styles.sheetFullScreen, { paddingTop: Math.max(insets.top, SPACING.sm) }]]}>
                        {!isKeyboardOpen ? <View style={styles.dragHandle} /> : null}
                        <View style={styles.sheetHeader}>
                            <Text style={styles.sheetTitle} numberOfLines={1}>
                                {modalTitle || label}
                            </Text>
                            <Pressable onPress={() => setVisible(false)} hitSlop={8} style={styles.closeBtn}>
                                <X size={18} color={COLORS.textSecondary} />
                            </Pressable>
                        </View>

                        {showSearch ? (
                            <View style={styles.searchBar}>
                                <Search size={17} color={COLORS.textMuted} />
                                <TextInput
                                    style={styles.searchInput}
                                    value={searchText}
                                    onChangeText={setSearchText}
                                    placeholder={searchPlaceholder || t("phoneBook.searchPlaceholder")}
                                    placeholderTextColor={COLORS.textMuted}
                                />
                                {searchText ? (
                                    <Pressable onPress={() => setSearchText("")} hitSlop={8}>
                                        <X size={16} color={COLORS.textMuted} />
                                    </Pressable>
                                ) : null}
                                <VoiceMicButton value={searchText} onChangeText={setSearchText} />
                            </View>
                        ) : null}

                        <FlatList
                            data={filteredOptions}
                            keyExtractor={(item) => `${item.value}::${item.label}`}
                            keyboardShouldPersistTaps="handled"
                            showsVerticalScrollIndicator={false}
                            contentContainerStyle={styles.listContent}
                            renderItem={({ item }) => {
                                const isSelected = item.value === value;
                                if (item.isAction) {
                                    const cleanActionTitle = item.label.replace(/^\+\s*/, "");
                                    return (
                                        <Pressable
                                            onPress={() => {
                                                onChange(item.value);
                                                setVisible(false);
                                            }}
                                            style={[styles.actionRow, isSelected && styles.actionRowSelected]}
                                        >
                                            <View style={styles.actionIconWrap}>
                                                <UserPlus size={16} color={COLORS.primary} />
                                            </View>
                                            <Text style={styles.actionLabel} numberOfLines={1}>
                                                {cleanActionTitle}
                                            </Text>
                                            <ChevronRight size={17} color={COLORS.primary} />
                                        </Pressable>
                                    );
                                }

                                return (
                                    <Pressable
                                        onPress={() => {
                                            onChange(item.value);
                                            setVisible(false);
                                        }}
                                        style={[styles.optionRow, isSelected && styles.optionRowSelected]}
                                    >
                                        <View style={[styles.radioOuter, isSelected && styles.radioOuterSelected, item.isMuted && styles.radioOuterMuted]}>
                                            {isSelected ? <View style={styles.radioInner} /> : null}
                                        </View>
                                        <View style={styles.optionTextCol}>
                                            <Text style={[styles.optionLabel, isSelected && styles.optionLabelSelected, item.isMuted && styles.optionLabelMuted]} numberOfLines={2}>
                                                {item.label}
                                            </Text>
                                            {item.subtitle ? (
                                                <Text style={styles.optionSubtitle} numberOfLines={1}>
                                                    {item.subtitle}
                                                </Text>
                                            ) : null}
                                        </View>
                                        {item.badge ? (
                                            <View style={[styles.badge, isSelected && styles.badgeSelected]}>
                                                <Text style={styles.badgeText}>{item.badge}</Text>
                                            </View>
                                        ) : null}
                                    </Pressable>
                                );
                            }}
                            ListEmptyComponent={
                                <View style={styles.emptyBox}>
                                    <Search size={24} color={COLORS.textMuted} />
                                    <Text style={styles.emptyText}>{t("common.noSearchResults")}</Text>
                                </View>
                            }
                        />
                    </View>
                </KeyboardAvoidingView>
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
        flexShrink: 1,
    },
    placeholderText: {
        color: COLORS.textMuted,
        fontWeight: "400",
    },
    badge: {
        backgroundColor: COLORS.primaryTint,
        paddingHorizontal: SPACING.sm,
        paddingVertical: 3,
        borderRadius: RADIUS.pill,
    },
    badgeSelected: {
        backgroundColor: COLORS.surface,
    },
    badgeText: {
        fontSize: 11,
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
        justifyContent: "flex-end",
    },
    sheet: {
        backgroundColor: COLORS.surface,
        borderTopLeftRadius: RADIUS.xl,
        borderTopRightRadius: RADIUS.xl,
        paddingTop: SPACING.sm,
        paddingBottom: SPACING.lg,
        maxHeight: "78%",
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
    sheetHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: SPACING.sm,
        paddingHorizontal: SPACING.lg,
        paddingBottom: SPACING.md,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.surfaceMuted,
    },
    sheetTitle: {
        flex: 1,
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
    searchBar: {
        minHeight: TOUCH_TARGET.smallHeight,
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
        backgroundColor: COLORS.surfaceMuted,
        borderRadius: RADIUS.md,
        borderWidth: 1,
        borderColor: COLORS.border,
        paddingHorizontal: SPACING.md,
        marginHorizontal: SPACING.lg,
        marginTop: SPACING.md,
        marginBottom: SPACING.xs,
    },
    searchInput: {
        flex: 1,
        fontSize: FONT_SIZES.sm,
        color: COLORS.textPrimary,
    },
    listContent: {
        paddingTop: SPACING.xs,
        paddingBottom: SPACING.md,
    },
    actionRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
        marginHorizontal: SPACING.lg,
        marginVertical: SPACING.xs,
        paddingHorizontal: SPACING.md,
        paddingVertical: 11,
        borderRadius: RADIUS.md,
        borderWidth: 1,
        borderColor: COLORS.primaryLight,
        backgroundColor: COLORS.primaryTint,
    },
    actionRowSelected: {
        borderColor: COLORS.primary,
        borderWidth: 1.5,
    },
    actionIconWrap: {
        width: 30,
        height: 30,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.surface,
        alignItems: "center",
        justifyContent: "center",
    },
    actionLabel: {
        flex: 1,
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.primary,
    },
    optionRow: {
        minHeight: TOUCH_TARGET.minHeight,
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
        paddingHorizontal: SPACING.lg,
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.surfaceMuted,
    },
    optionRowSelected: {
        backgroundColor: "#F6FBF7",
    },
    radioOuter: {
        width: 20,
        height: 20,
        borderRadius: RADIUS.pill,
        borderWidth: 2,
        borderColor: COLORS.textMuted,
        alignItems: "center",
        justifyContent: "center",
    },
    radioOuterSelected: {
        borderColor: COLORS.primary,
    },
    radioOuterMuted: {
        borderColor: COLORS.border,
    },
    radioInner: {
        width: 10,
        height: 10,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.primary,
    },
    optionTextCol: {
        flex: 1,
        gap: 2,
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
    optionLabelMuted: {
        color: COLORS.textSecondary,
        fontWeight: "500",
    },
    optionSubtitle: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        fontWeight: "500",
    },
    emptyBox: {
        paddingVertical: SPACING.xl,
        alignItems: "center",
        gap: SPACING.sm,
    },
    emptyText: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.textMuted,
        textAlign: "center",
    },
});
