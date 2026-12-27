import { AlertTriangle } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View, type ViewStyle } from "react-native";
import { COLORS, FONT_SIZES, RADIUS, SPACING } from "@/constants";
import { useAppStore } from "@/store";
import { parseFarmYearStartYear } from "@/utils";

interface IViewingOldYearBannerProps {
    style?: ViewStyle;
}

export const ViewingOldYearBanner = ({ style }: IViewingOldYearBannerProps) => {
    const { t } = useTranslation();
    const farmYears = useAppStore((state) => state.farmYears);
    const activeFarmYear = useAppStore((state) => state.activeFarmYear);
    const setActiveFarmYear = useAppStore((state) => state.setActiveFarmYear);

    const currentYear = farmYears.find((y) => y.isCurrent);
    if (!activeFarmYear || !currentYear || activeFarmYear.id === currentYear.id) {
        return null;
    }

    const activeStart = parseFarmYearStartYear(activeFarmYear.label, activeFarmYear.startDate);
    const currentStart = parseFarmYearStartYear(currentYear.label, currentYear.startDate);
    const isPastYear = activeStart !== null && currentStart !== null ? activeStart < currentStart : true;

    const messageText = isPastYear
        ? t("farmYear.viewingOldYearWarning", { viewing: activeFarmYear.label, current: currentYear.label })
        : t("farmYear.viewingOtherYearWarning", { viewing: activeFarmYear.label, current: currentYear.label });

    return (
        <View style={[styles.banner, style]}>
            <View style={styles.leftRow}>
                <AlertTriangle size={15} color={COLORS.warning} />
                <Text style={styles.bannerText}>{messageText}</Text>
            </View>
            <Pressable onPress={() => void setActiveFarmYear(currentYear)} style={styles.switchBtn} hitSlop={6}>
                <Text style={styles.switchBtnText}>{t("farmYear.switchToCurrentBtn", { current: currentYear.label })}</Text>
            </Pressable>
        </View>
    );
};

const styles = StyleSheet.create({
    banner: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: SPACING.sm,
        backgroundColor: COLORS.warningTint,
        borderWidth: 1,
        borderColor: COLORS.accent,
        borderRadius: RADIUS.md,
        paddingHorizontal: SPACING.sm + 4,
        paddingVertical: SPACING.xs + 3,
        marginBottom: SPACING.sm + 2,
    },
    leftRow: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    bannerText: {
        flex: 1,
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.warning,
        lineHeight: 17,
    },
    switchBtn: {
        backgroundColor: COLORS.warning,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.sm + 3,
        paddingVertical: 5,
    },
    switchBtnText: {
        fontSize: 11,
        fontWeight: "800",
        color: COLORS.textOnPrimary,
    },
});
