import { TrendingDown, TrendingUp } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { COLORS, FONT_SIZES, RADIUS, SPACING } from "@/constants";
import type { IMandiPriceListItem } from "@/types";
import { formatRupees } from "@/utils";

export const MandiPriceTableHeader = () => {
    const { t } = useTranslation();
    return (
        <View style={styles.headerRow}>
            <Text style={[styles.headerCell, styles.colCrop]} numberOfLines={1}>
                {t("mandi.tableColCrop")}
            </Text>
            <Text style={[styles.headerCell, styles.headerColCenter, styles.colMin]} numberOfLines={1}>
                {t("mandi.tableColMin")}
            </Text>
            <Text style={[styles.headerCell, styles.headerColCenter, styles.colMax, styles.headerMaxText]} numberOfLines={1}>
                {t("mandi.tableColMax")}
            </Text>
            <Text style={[styles.headerCell, styles.headerColCenter, styles.colModal, styles.headerModalText]} numberOfLines={1}>
                {t("mandi.tableColModal")}
            </Text>
        </View>
    );
};

interface IMandiPriceTableRowProps {
    item: IMandiPriceListItem;
    index: number;
    isLast: boolean;
    onPress: () => void;
    onShare: () => void;
}

export const MandiPriceTableRow = ({ item, index, isLast, onPress, onShare }: IMandiPriceTableRowProps) => {
    const titleText = item.commodityNameGujarati || item.commodityName;
    const varietyText = item.variety && item.variety !== "Other" ? `${item.variety} • ${item.grade}` : item.grade;
    const hasChange = item.priceChange !== null && item.priceChange !== 0;
    const isUp = (item.priceChange ?? 0) > 0;

    return (
        <Pressable onPress={onPress} onLongPress={onShare} style={({ pressed }) => [styles.row, index % 2 === 1 && styles.rowAlt, isLast && styles.rowLast, pressed && styles.rowPressed]}>
            <View style={styles.colCrop}>
                <View style={styles.cropTitleRow}>
                    {item.isMyCrop ? <View style={styles.myCropDot} /> : null}
                    <Text style={styles.cropTitle} numberOfLines={1}>
                        {titleText}
                    </Text>
                </View>
                <Text style={styles.cropSub} numberOfLines={1}>
                    {varietyText}
                </Text>
            </View>

            <View style={styles.colMin}>
                <Text style={styles.minText} numberOfLines={1}>
                    {formatRupees(item.prices.minPrice)}
                </Text>
            </View>

            <View style={styles.colMax}>
                <Text style={styles.maxText} numberOfLines={1}>
                    {formatRupees(item.prices.maxPrice)}
                </Text>
            </View>

            <View style={styles.colModal}>
                <View style={styles.modalBadge}>
                    <Text style={styles.modalText} numberOfLines={1}>
                        {formatRupees(item.prices.modalPrice)}
                    </Text>
                </View>
                {hasChange ? (
                    <View style={styles.deltaRow}>
                        {isUp ? <TrendingUp size={10} color={COLORS.success} /> : <TrendingDown size={10} color={COLORS.danger} />}
                        <Text style={[styles.deltaText, { color: isUp ? COLORS.success : COLORS.danger }]} numberOfLines={1}>
                            {isUp ? "+" : "-"}
                            {formatRupees(Math.abs(item.priceChange ?? 0))}
                        </Text>
                    </View>
                ) : null}
            </View>
        </Pressable>
    );
};

const styles = StyleSheet.create({
    headerRow: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#FBF7EE",
        marginHorizontal: SPACING.md,
        marginTop: SPACING.xs,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 10,
        borderTopLeftRadius: RADIUS.lg,
        borderTopRightRadius: RADIUS.lg,
        borderWidth: 1,
        borderBottomWidth: 1.5,
        borderColor: COLORS.border,
    },
    headerCell: {
        fontSize: 11.5,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    headerColCenter: {
        fontSize: 11.5,
        textAlign: "center",
        color: COLORS.textSecondary,
    },
    headerMaxText: {
        color: COLORS.success,
    },
    headerModalText: {
        color: COLORS.warning,
    },
    row: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: COLORS.surface,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 10,
        borderLeftWidth: 1,
        borderRightWidth: 1,
        borderBottomWidth: 1,
        borderColor: COLORS.border,
    },
    rowAlt: {
        backgroundColor: "#FCFBF8",
    },
    rowLast: {
        borderBottomLeftRadius: RADIUS.lg,
        borderBottomRightRadius: RADIUS.lg,
    },
    rowPressed: {
        backgroundColor: COLORS.surfaceMuted,
    },
    colCrop: {
        flex: 1,
        paddingRight: 6,
        gap: 1.5,
    },
    cropTitleRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
    },
    myCropDot: {
        width: 6,
        height: 6,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.primary,
    },
    cropTitle: {
        flexShrink: 1,
        fontSize: FONT_SIZES.sm - 0.5,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    cropSub: {
        fontSize: 10.5,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    colMin: {
        width: 64,
        alignItems: "center",
        justifyContent: "center",
    },
    colMax: {
        width: 64,
        alignItems: "center",
        justifyContent: "center",
    },
    colModal: {
        width: 82,
        alignItems: "center",
        justifyContent: "center",
        gap: 3,
    },
    minText: {
        fontSize: 12.5,
        fontWeight: "600",
        color: COLORS.textSecondary,
        textAlign: "center",
    },
    maxText: {
        fontSize: 12.5,
        fontWeight: "700",
        color: COLORS.success,
        textAlign: "center",
    },
    modalBadge: {
        backgroundColor: COLORS.warningTint,
        borderRadius: RADIUS.sm,
        paddingHorizontal: 7,
        paddingVertical: 2.5,
        borderWidth: 1,
        borderColor: "#FDE68A",
    },
    modalText: {
        fontSize: 12.5,
        fontWeight: "800",
        color: COLORS.warning,
        textAlign: "center",
    },
    deltaRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 2.5,
    },
    deltaText: {
        fontSize: 10.5,
        fontWeight: "700",
    },
});
