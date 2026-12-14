import type { ReactNode } from "react";
import { StyleSheet, View, type ViewStyle } from "react-native";
import { COLORS, RADIUS, SPACING } from "../../constants";

interface IAppCardProps {
    children: ReactNode;
    style?: ViewStyle;
}

export const AppCard = ({ children, style }: IAppCardProps) => {
    return <View style={[styles.card, style]}>{children}</View>;
};

const styles = StyleSheet.create({
    card: {
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.lg,
        padding: SPACING.lg,
        borderWidth: 1,
        borderColor: COLORS.border,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
        elevation: 2,
    },
});
