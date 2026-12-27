import { Share2 } from "lucide-react-native";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { ScalePressable } from "@/components/ui";
import { COLORS, FONT_SIZES, RADIUS, SPACING, TOUCH_TARGET } from "@/constants";

interface IShareReportButtonProps {
    title: string;
    onPress: () => void;
}

export const ShareReportButton = ({ title, onPress }: IShareReportButtonProps) => {
    return (
        <ScalePressable onPress={onPress} activeScale={0.97} style={styles.wrapper} contentStyle={styles.content}>
            <View style={StyleSheet.absoluteFill} pointerEvents="none">
                <Svg width="100%" height="100%">
                    <Defs>
                        <LinearGradient id="shareBtnGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                            <Stop offset="0%" stopColor="#1B5E20" />
                            <Stop offset="55%" stopColor="#2E7D32" />
                            <Stop offset="100%" stopColor="#16A34A" />
                        </LinearGradient>
                    </Defs>
                    <Rect x="0" y="0" width="100%" height="100%" fill="url(#shareBtnGrad)" />
                </Svg>
            </View>
            <View style={styles.iconCircle}>
                <Share2 size={16} color={COLORS.primary} />
            </View>
            <Text style={styles.label} numberOfLines={1}>
                {title}
            </Text>
        </ScalePressable>
    );
};

const styles = StyleSheet.create({
    wrapper: {
        borderRadius: RADIUS.md,
        overflow: "hidden",
        elevation: 3,
        shadowColor: "#1B5E20",
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.22,
        shadowRadius: 6,
    },
    content: {
        minHeight: TOUCH_TARGET.smallHeight + 4,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: SPACING.lg,
        paddingVertical: SPACING.sm + 2,
        gap: SPACING.sm,
    },
    iconCircle: {
        width: 28,
        height: 28,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.textOnPrimary,
        alignItems: "center",
        justifyContent: "center",
    },
    label: {
        fontSize: FONT_SIZES.sm + 1,
        fontWeight: "800",
        color: COLORS.textOnPrimary,
        flexShrink: 1,
    },
});
