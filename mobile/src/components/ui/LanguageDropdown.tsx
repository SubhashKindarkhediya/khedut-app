import { Check, ChevronDown, X } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { COLORS, FONT_SIZES, LANGUAGE_OPTIONS, RADIUS, SPACING, TOUCH_TARGET } from "../../constants";
import { authService } from "../../services";
import { useAppStore, useAuthStore } from "../../store";

/**
 * Compact header language dropdown pill (e.g. "GU ▾") matching clean mobile headers.
 */
export const LanguageDropdown = () => {
    const { t } = useTranslation();
    const language = useAppStore((state) => state.language);
    const setLanguage = useAppStore((state) => state.setLanguage);
    const user = useAuthStore((state) => state.user);
    const updateUser = useAuthStore((state) => state.updateUser);
    const [visible, setVisible] = useState(false);

    const activeCodeLabel = language.toUpperCase();

    return (
        <>
            <Pressable onPress={() => setVisible(true)} style={styles.pill}>
                <Text style={styles.pillText}>{activeCodeLabel}</Text>
                <ChevronDown size={15} color={COLORS.textPrimary} />
            </Pressable>

            <Modal visible={visible} transparent animationType="fade" onRequestClose={() => setVisible(false)}>
                <Pressable style={styles.backdrop} onPress={() => setVisible(false)}>
                    <Pressable style={styles.sheet} onPress={() => undefined}>
                        <View style={styles.sheetHeader}>
                            <Text style={styles.sheetTitle}>{t("common.changeLanguage")}</Text>
                            <Pressable onPress={() => setVisible(false)} hitSlop={8}>
                                <X size={20} color={COLORS.textSecondary} />
                            </Pressable>
                        </View>

                        {LANGUAGE_OPTIONS.map((option) => {
                            const isSelected = language === option.code;
                            return (
                                <Pressable
                                    key={option.code}
                                    onPress={() => {
                                        void setLanguage(option.code);
                                        if (user?.id) {
                                            updateUser({ ...user, language: option.code });
                                            void authService.updateProfile(user.id, { language: option.code }).catch(() => undefined);
                                        }
                                        setVisible(false);
                                    }}
                                    style={[styles.optionRow, isSelected && styles.optionRowSelected]}
                                >
                                    <Text style={[styles.optionLabel, isSelected && styles.optionLabelSelected]}>
                                        {option.nativeLabel} ({option.code.toUpperCase()})
                                    </Text>
                                    {isSelected ? <Check size={18} color={COLORS.primary} /> : null}
                                </Pressable>
                            );
                        })}
                    </Pressable>
                </Pressable>
            </Modal>
        </>
    );
};

const styles = StyleSheet.create({
    pill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: COLORS.surface,
        borderWidth: 1,
        borderColor: COLORS.border,
        borderRadius: RADIUS.md,
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.sm,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.04,
        shadowRadius: 3,
        elevation: 1,
    },
    pillText: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    backdrop: {
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.4)",
        justifyContent: "center",
        padding: SPACING.xl,
    },
    sheet: {
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.lg,
        padding: SPACING.lg,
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
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    optionRow: {
        minHeight: TOUCH_TARGET.smallHeight + 4,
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
