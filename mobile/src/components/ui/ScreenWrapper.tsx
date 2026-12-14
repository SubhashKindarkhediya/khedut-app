import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { COLORS, SPACING } from "../../constants";

interface IScreenWrapperProps {
    children: ReactNode;
    scrollable?: boolean;
    padded?: boolean;
    style?: ViewStyle;
    contentContainerStyle?: ViewStyle;
}

export const ScreenWrapper = ({ children, scrollable = false, padded = true, style, contentContainerStyle }: IScreenWrapperProps) => {
    const paddingStyle = padded ? styles.padded : undefined;

    return (
        <SafeAreaView style={[styles.safeArea, style]} edges={["top", "left", "right"]}>
            <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : "height"}>
                {scrollable ? (
                    <ScrollView
                        style={styles.flex}
                        contentContainerStyle={[styles.scrollContent, paddingStyle, contentContainerStyle]}
                        keyboardShouldPersistTaps="handled"
                        showsVerticalScrollIndicator={false}
                    >
                        {children}
                    </ScrollView>
                ) : (
                    <View style={[styles.flex, paddingStyle, contentContainerStyle]}>{children}</View>
                )}
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: COLORS.background,
    },
    flex: {
        flex: 1,
    },
    padded: {
        paddingHorizontal: SPACING.lg,
    },
    scrollContent: {
        flexGrow: 1,
        paddingBottom: SPACING.xl,
    },
});
