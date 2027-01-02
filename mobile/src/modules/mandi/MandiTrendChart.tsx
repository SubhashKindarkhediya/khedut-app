import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Defs, Line, LinearGradient, Polygon, Polyline, Stop } from "react-native-svg";
import { COLORS, RADIUS, SPACING } from "@/constants";
import type { IMandiTrendPoint } from "@/types";
import { formatDisplayDate, formatRupees } from "@/utils";

interface IMandiTrendChartProps {
    series: IMandiTrendPoint[];
}

export const MandiTrendChart = ({ series }: IMandiTrendChartProps) => {
    const { t } = useTranslation();
    const [chartWidth, setChartWidth] = useState(300);

    if (series.length < 2) {
        return null;
    }

    const chartHeight = 160;
    const padX = 14;
    const padY = 16;
    const plotW = Math.max(120, chartWidth - padX * 2);
    const plotH = chartHeight - padY * 2;

    const values = series.map((p) => p.modalPrice);
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const range = maxVal - minVal || Math.max(1, maxVal * 0.1);

    const coords = series.map((p, idx) => {
        const x = series.length === 1 ? padX + plotW / 2 : padX + (idx / (series.length - 1)) * plotW;
        const normalizedY = (p.modalPrice - minVal) / range;
        const y = padY + plotH - normalizedY * plotH;
        return { x, y, point: p };
    });

    const linePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
    const areaPoints = `${coords[0].x.toFixed(1)},${(padY + plotH).toFixed(1)} ${linePoints} ${coords[coords.length - 1].x.toFixed(1)},${(padY + plotH).toFixed(1)}`;

    const firstLabel = formatDisplayDate(series[0].arrivalDate).slice(0, 5);
    const midLabel = series.length > 2 ? formatDisplayDate(series[Math.floor(series.length / 2)].arrivalDate).slice(0, 5) : "";
    const lastLabel = formatDisplayDate(series[series.length - 1].arrivalDate).slice(0, 5);

    return (
        <View style={styles.container}>
            <View style={styles.yRangeRow}>
                <Text style={styles.yLabel}>
                    {t("mandi.maxPriceLabel")}: {formatRupees(maxVal)}
                </Text>
                <Text style={styles.yLabel}>
                    {t("mandi.minPriceLabel")}: {formatRupees(minVal)}
                </Text>
            </View>

            <View
                style={styles.svgBox}
                onLayout={(e) => {
                    const nextW = Math.floor(e.nativeEvent.layout.width);
                    if (nextW > 40) {
                        setChartWidth(nextW);
                    }
                }}
            >
                <Svg width={chartWidth} height={chartHeight}>
                    <Defs>
                        <LinearGradient id="mandiGrad" x1="0" y1="0" x2="0" y2="1">
                            <Stop offset="0" stopColor={COLORS.accent} stopOpacity="0.28" />
                            <Stop offset="1" stopColor={COLORS.accent} stopOpacity="0.02" />
                        </LinearGradient>
                    </Defs>

                    <Line x1={padX} y1={padY} x2={chartWidth - padX} y2={padY} stroke={COLORS.surfaceMuted} strokeWidth={1} strokeDasharray="4,4" />
                    <Line x1={padX} y1={padY + plotH / 2} x2={chartWidth - padX} y2={padY + plotH / 2} stroke={COLORS.surfaceMuted} strokeWidth={1} strokeDasharray="4,4" />
                    <Line x1={padX} y1={padY + plotH} x2={chartWidth - padX} y2={padY + plotH} stroke={COLORS.border} strokeWidth={1} />

                    <Polygon points={areaPoints} fill="url(#mandiGrad)" />
                    <Polyline points={linePoints} fill="none" stroke={COLORS.warning} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />

                    {coords.map((c, idx) => (
                        <Circle
                            key={c.point.arrivalDate}
                            cx={c.x}
                            cy={c.y}
                            r={idx === coords.length - 1 ? 4.5 : 3}
                            fill={idx === coords.length - 1 ? COLORS.warning : COLORS.surface}
                            stroke={COLORS.warning}
                            strokeWidth={2}
                        />
                    ))}
                </Svg>
            </View>

            <View style={styles.xAxisRow}>
                <Text style={styles.xLabel}>{firstLabel}</Text>
                {midLabel ? <Text style={styles.xLabel}>{midLabel}</Text> : null}
                <Text style={styles.xLabel}>{lastLabel}</Text>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.lg,
        borderWidth: 1,
        borderColor: COLORS.border,
        padding: SPACING.md,
        gap: SPACING.xs,
    },
    yRangeRow: {
        flexDirection: "row",
        justifyContent: "space-between",
    },
    yLabel: {
        fontSize: 11,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    svgBox: {
        width: "100%",
        height: 160,
    },
    xAxisRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        paddingHorizontal: 6,
    },
    xLabel: {
        fontSize: 11,
        fontWeight: "600",
        color: COLORS.textMuted,
    },
});
