import type { ComponentRef, ReactNode, RefObject } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type ViewStyle } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { COLORS, SPACING } from "../../constants";

interface IScreenWrapperProps {
    children: ReactNode;
    footer?: ReactNode;
    scrollable?: boolean;
    padded?: boolean;
    style?: ViewStyle;
    contentContainerStyle?: ViewStyle;
    scrollRef?: RefObject<ComponentRef<typeof ScrollView> | null>;
}

export const ScreenWrapper = ({ children, footer, scrollable = false, padded = true, style, contentContainerStyle, scrollRef }: IScreenWrapperProps) => {
    const insets = useSafeAreaInsets();
    const paddingStyle = padded ? styles.padded : undefined;

    return (
        <SafeAreaView style={[styles.safeArea, style]} edges={["top", "left", "right"]}>
            <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : "height"}>
                {scrollable ? (
                    <ScrollView
                        ref={scrollRef}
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

                {footer ? <View style={[styles.footerContainer, { paddingBottom: Math.max(insets.bottom, SPACING.md) }]}>{footer}</View> : null}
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
    footerContainer: {
        backgroundColor: COLORS.surface,
        borderTopWidth: 1,
        borderTopColor: COLORS.border,
        paddingHorizontal: SPACING.lg,
        paddingTop: SPACING.sm + 2,
        shadowColor: "#1F2937",
        shadowOffset: { width: 0, height: -2 },
        shadowOpacity: 0.05,
        shadowRadius: 6,
        elevation: 6,
    },
});
