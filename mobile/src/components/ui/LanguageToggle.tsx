import { Pressable, StyleSheet, Text, View } from "react-native";
import { COLORS, FONT_SIZES, LANGUAGE_OPTIONS, RADIUS, SPACING } from "../../constants";
import { authService } from "../../services";
import { useAppStore, useAuthStore } from "../../store";

interface ILanguageToggleProps {
    compact?: boolean;
}

export const LanguageToggle = ({ compact = false }: ILanguageToggleProps) => {
    const language = useAppStore((state) => state.language);
    const setLanguage = useAppStore((state) => state.setLanguage);
    const user = useAuthStore((state) => state.user);
    const updateUser = useAuthStore((state) => state.updateUser);

    return (
        <View style={styles.container}>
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
                        }}
                        style={[styles.pill, isSelected && styles.pillActive]}
                    >
                        <Text style={[styles.label, isSelected && styles.labelActive]}>{compact ? option.shortLabel : option.nativeLabel}</Text>
                    </Pressable>
                );
            })}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flexDirection: "row",
        backgroundColor: COLORS.surfaceMuted,
        borderRadius: RADIUS.pill,
        padding: SPACING.xs,
        borderWidth: 1,
        borderColor: COLORS.border,
        alignSelf: "flex-start",
    },
    pill: {
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.xs + 2,
        borderRadius: RADIUS.pill,
    },
    pillActive: {
        backgroundColor: COLORS.primary,
    },
    label: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    labelActive: {
        color: COLORS.textOnPrimary,
    },
});
