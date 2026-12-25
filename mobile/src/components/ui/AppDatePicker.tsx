import { Calendar, ChevronLeft, ChevronRight, X } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Modal, Pressable, StyleSheet, Text, TextInput, View, type ViewStyle } from "react-native";
import { COLORS, FONT_SIZES, RADIUS, SPACING, TOUCH_TARGET } from "../../constants";
import { getTodayIsoDate } from "../../utils";

interface IAppDatePickerProps {
    label: string;
    value: string;
    onChange: (value: string) => void;
    onBlur?: () => void;
    placeholder?: string;
    error?: string;
    allowToday?: boolean;
    allowClear?: boolean;
    containerStyle?: ViewStyle;
}

const DEFAULT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DEFAULT_WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

const toIsoDate = (year: number, monthIndex: number, day: number): string => {
    return `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
};

const isValidCalendarDate = (year: number, month: number, day: number): boolean => {
    const date = new Date(year, month - 1, day);
    return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
};

const parseIsoDate = (raw?: string): { year: number; monthIndex: number; day: number } | null => {
    const trimmed = (raw || "").trim();
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
    if (!match) {
        return null;
    }
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (!isValidCalendarDate(year, month, day)) {
        return null;
    }
    return { year, monthIndex: month - 1, day };
};

const formatIsoToDisplay = (iso?: string): string => {
    const parsed = parseIsoDate(iso);
    if (!parsed) {
        return iso || "";
    }
    const dd = String(parsed.day).padStart(2, "0");
    const mm = String(parsed.monthIndex + 1).padStart(2, "0");
    const yyyy = String(parsed.year);
    return `${dd}/${mm}/${yyyy}`;
};

/**
 * Parses user-entered DD/MM/YY (or DD/MM/YYYY) into canonical ISO YYYY-MM-DD.
 */
const parseDisplayToIso = (raw: string): string | null => {
    const trimmed = raw.trim();
    const match = /^(\d{2})\/(\d{2})\/(\d{2}|\d{4})$/.exec(trimmed);
    if (!match) {
        return null;
    }
    const day = Number(match[1]);
    const month = Number(match[2]);
    const rawYear = match[3];
    const year = rawYear.length === 2 ? 2000 + Number(rawYear) : Number(rawYear);
    if (!isValidCalendarDate(year, month, day)) {
        return null;
    }
    return toIsoDate(year, month - 1, day);
};

const formatTypedDateInput = (nextText: string, prevText: string): string => {
    const cleaned = nextText.replace(/[^\d/]/g, "");
    const isDeleting = nextText.length < prevText.length;

    if (isDeleting) {
        return cleaned.slice(0, 10);
    }

    // Auto-insert slashes when user types digits continuously (e.g. 150626 -> 15/06/26)
    const digitsOnly = cleaned.replace(/\//g, "");
    const endsWithSlash = cleaned.endsWith("/");
    if (!cleaned.includes("/") || (digitsOnly.length >= 2 && cleaned.split("/").every((part) => part.length <= 4))) {
        if (digitsOnly.length < 2) {
            return digitsOnly;
        }
        if (digitsOnly.length === 2) {
            return endsWithSlash || !prevText.endsWith("/") ? `${digitsOnly}/` : digitsOnly;
        }
        if (digitsOnly.length <= 4) {
            const mm = digitsOnly.slice(2, 4);
            return `${digitsOnly.slice(0, 2)}/${mm}${mm.length === 2 && (endsWithSlash || !prevText.endsWith("/")) ? "/" : ""}`;
        }
        const yearDigits = digitsOnly.slice(4, 8);
        return `${digitsOnly.slice(0, 2)}/${digitsOnly.slice(2, 4)}/${yearDigits}`;
    }

    return cleaned.slice(0, 10);
};

export const AppDatePicker = ({ label, value, onChange, onBlur, placeholder = "DD/MM/YYYY", error, allowToday = true, allowClear = true, containerStyle }: IAppDatePickerProps) => {
    const { t } = useTranslation();
    const [visible, setVisible] = useState(false);
    const [isFocused, setIsFocused] = useState(false);
    const [displayText, setDisplayText] = useState(() => formatIsoToDisplay(value));
    const lastEmittedRef = useRef(value);

    useEffect(() => {
        if (value !== lastEmittedRef.current) {
            lastEmittedRef.current = value;
            setDisplayText(formatIsoToDisplay(value));
        }
    }, [value]);

    const todayIso = getTodayIsoDate();
    const parsedSelected = useMemo(() => parseIsoDate(value), [value]);
    const selectedIso = parsedSelected ? toIsoDate(parsedSelected.year, parsedSelected.monthIndex, parsedSelected.day) : null;

    const now = new Date();
    const [viewYear, setViewYear] = useState(parsedSelected?.year ?? now.getFullYear());
    const [viewMonthIndex, setViewMonthIndex] = useState(parsedSelected?.monthIndex ?? now.getMonth());

    const months = useMemo(() => {
        const translated = t("datePicker.months", { returnObjects: true });
        return Array.isArray(translated) && translated.length === 12 ? (translated as string[]) : DEFAULT_MONTHS;
    }, [t]);

    const weekdays = useMemo(() => {
        const translated = t("datePicker.weekdays", { returnObjects: true });
        return Array.isArray(translated) && translated.length === 7 ? (translated as string[]) : DEFAULT_WEEKDAYS;
    }, [t]);

    const calendarCells = useMemo(() => {
        const firstDayOfWeek = new Date(viewYear, viewMonthIndex, 1).getDay();
        const daysInMonth = new Date(viewYear, viewMonthIndex + 1, 0).getDate();
        const cells: Array<{ key: string; day: number | null; iso: string | null }> = [];

        for (let i = 0; i < firstDayOfWeek; i++) {
            cells.push({ key: `lead-${i}`, day: null, iso: null });
        }
        for (let day = 1; day <= daysInMonth; day++) {
            cells.push({ key: `day-${day}`, day, iso: toIsoDate(viewYear, viewMonthIndex, day) });
        }
        while (cells.length % 7 !== 0) {
            cells.push({ key: `trail-${cells.length}`, day: null, iso: null });
        }
        return cells;
    }, [viewYear, viewMonthIndex]);

    const emitValue = (nextValue: string, nextDisplay?: string) => {
        lastEmittedRef.current = nextValue;
        if (nextDisplay !== undefined) {
            setDisplayText(nextDisplay);
        }
        onChange(nextValue);
    };

    const handleTextChange = (rawText: string) => {
        const formatted = formatTypedDateInput(rawText, displayText);
        setDisplayText(formatted);
        const trimmed = formatted.trim();
        if (!trimmed) {
            emitValue("");
            return;
        }
        const parsedIso = parseDisplayToIso(trimmed);
        emitValue(parsedIso ?? trimmed);
    };

    const openCalendar = () => {
        const current = parseIsoDate(value);
        const today = new Date();
        setViewYear(current?.year ?? today.getFullYear());
        setViewMonthIndex(current?.monthIndex ?? today.getMonth());
        setVisible(true);
    };

    const goPrevMonth = () => {
        if (viewMonthIndex === 0) {
            setViewMonthIndex(11);
            setViewYear((y) => y - 1);
        } else {
            setViewMonthIndex((m) => m - 1);
        }
    };

    const goNextMonth = () => {
        if (viewMonthIndex === 11) {
            setViewMonthIndex(0);
            setViewYear((y) => y + 1);
        } else {
            setViewMonthIndex((m) => m + 1);
        }
    };

    const handleSelectIso = (iso: string) => {
        emitValue(iso, formatIsoToDisplay(iso));
        setVisible(false);
    };

    return (
        <View style={[styles.container, containerStyle]}>
            <View style={styles.headerRow}>
                <Text style={styles.label}>{label}</Text>
                <View style={styles.quickActions}>
                    {allowToday ? (
                        <Pressable onPress={() => emitValue(getTodayIsoDate(), formatIsoToDisplay(getTodayIsoDate()))} style={styles.todayChip}>
                            <Text style={styles.todayChipText}>{t("actions.today")}</Text>
                        </Pressable>
                    ) : null}
                    {allowClear && (value || displayText) ? (
                        <Pressable onPress={() => emitValue("", "")} style={styles.clearChip}>
                            <Text style={styles.clearChipText}>{t("actions.clear")}</Text>
                        </Pressable>
                    ) : null}
                </View>
            </View>

            <View style={[styles.inputWrapper, isFocused && styles.focused, Boolean(error) && styles.errorBorder]}>
                <TextInput
                    style={styles.input}
                    value={displayText}
                    onChangeText={handleTextChange}
                    placeholder={placeholder}
                    placeholderTextColor={COLORS.textMuted}
                    keyboardType="numbers-and-punctuation"
                    maxLength={10}
                    onFocus={() => setIsFocused(true)}
                    onBlur={() => {
                        setIsFocused(false);
                        onBlur?.();
                    }}
                />
                <Pressable onPress={openCalendar} style={styles.calendarIconBtn} hitSlop={6}>
                    <Calendar size={18} color={COLORS.primary} />
                </Pressable>
            </View>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <Modal visible={visible} transparent animationType="fade" onRequestClose={() => setVisible(false)}>
                <View style={styles.backdrop}>
                    <Pressable style={StyleSheet.absoluteFill} onPress={() => setVisible(false)} />
                    <View style={styles.modalCard}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>{t("datePicker.selectDate")}</Text>
                            <Pressable onPress={() => setVisible(false)} hitSlop={8}>
                                <X size={20} color={COLORS.textSecondary} />
                            </Pressable>
                        </View>

                        {/* Year & Month Controls */}
                        <View style={styles.navBar}>
                            <View style={styles.navGroup}>
                                <Pressable onPress={goPrevMonth} style={styles.navArrowBtn} hitSlop={6}>
                                    <ChevronLeft size={18} color={COLORS.textPrimary} />
                                </Pressable>
                                <Text style={styles.monthText}>{months[viewMonthIndex]}</Text>
                                <Pressable onPress={goNextMonth} style={styles.navArrowBtn} hitSlop={6}>
                                    <ChevronRight size={18} color={COLORS.textPrimary} />
                                </Pressable>
                            </View>

                            <View style={styles.navGroup}>
                                <Pressable onPress={() => setViewYear((y) => y - 1)} style={styles.navArrowBtn} hitSlop={6}>
                                    <ChevronLeft size={18} color={COLORS.textPrimary} />
                                </Pressable>
                                <Text style={styles.yearText}>{viewYear}</Text>
                                <Pressable onPress={() => setViewYear((y) => y + 1)} style={styles.navArrowBtn} hitSlop={6}>
                                    <ChevronRight size={18} color={COLORS.textPrimary} />
                                </Pressable>
                            </View>
                        </View>

                        {/* Weekday Strip */}
                        <View style={styles.weekdayRow}>
                            {weekdays.map((dayName) => (
                                <View key={dayName} style={styles.gridCell}>
                                    <Text style={styles.weekdayText}>{dayName}</Text>
                                </View>
                            ))}
                        </View>

                        {/* Day Cells */}
                        <View style={styles.daysGrid}>
                            {calendarCells.map((cell) => {
                                if (!cell.day || !cell.iso) {
                                    return <View key={cell.key} style={styles.gridCell} />;
                                }
                                const cellIso = cell.iso;
                                const isSelected = selectedIso === cellIso;
                                const isToday = todayIso === cellIso;
                                return (
                                    <View key={cell.key} style={styles.gridCell}>
                                        <Pressable onPress={() => handleSelectIso(cellIso)} style={[styles.dayCircle, isToday && !isSelected && styles.dayToday, isSelected && styles.daySelected]}>
                                            <Text style={[styles.dayText, isToday && !isSelected && styles.dayTodayText, isSelected && styles.daySelectedText]}>{cell.day}</Text>
                                        </Pressable>
                                    </View>
                                );
                            })}
                        </View>

                        {/* Modal Quick Footer */}
                        <View style={styles.modalFooter}>
                            {allowToday ? (
                                <Pressable onPress={() => handleSelectIso(getTodayIsoDate())} style={styles.modalTodayBtn}>
                                    <Calendar size={15} color={COLORS.primary} />
                                    <Text style={styles.modalTodayText}>{t("actions.today")}</Text>
                                </Pressable>
                            ) : (
                                <View />
                            )}

                            {allowClear && (value || displayText) ? (
                                <Pressable
                                    onPress={() => {
                                        emitValue("", "");
                                        setVisible(false);
                                    }}
                                    style={styles.modalClearBtn}
                                >
                                    <Text style={styles.modalClearText}>{t("actions.clear")}</Text>
                                </Pressable>
                            ) : null}
                        </View>
                    </View>
                </View>
            </Modal>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        marginBottom: SPACING.md,
    },
    headerRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: SPACING.sm,
        marginBottom: SPACING.xs,
    },
    label: {
        flex: 1,
        fontSize: FONT_SIZES.sm,
        fontWeight: "600",
        color: COLORS.textPrimary,
    },
    quickActions: {
        flexDirection: "row",
        gap: SPACING.xs,
    },
    todayChip: {
        backgroundColor: COLORS.primaryTint,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 3,
    },
    todayChipText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.primary,
    },
    clearChip: {
        backgroundColor: COLORS.surfaceMuted,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 3,
    },
    clearChipText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    inputWrapper: {
        minHeight: TOUCH_TARGET.minHeight,
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: COLORS.surface,
        borderWidth: 1.5,
        borderColor: COLORS.border,
        borderRadius: RADIUS.md,
        paddingLeft: SPACING.md,
        paddingRight: SPACING.xs + 2,
    },
    focused: {
        borderColor: COLORS.borderFocused,
    },
    errorBorder: {
        borderColor: COLORS.danger,
    },
    input: {
        flex: 1,
        fontSize: FONT_SIZES.md,
        color: COLORS.textPrimary,
        paddingVertical: SPACING.sm,
    },
    calendarIconBtn: {
        width: 36,
        height: 36,
        borderRadius: RADIUS.sm,
        backgroundColor: COLORS.primaryTint,
        alignItems: "center",
        justifyContent: "center",
    },
    errorText: {
        marginTop: SPACING.xs,
        fontSize: FONT_SIZES.xs,
        color: COLORS.danger,
    },
    backdrop: {
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.45)",
        justifyContent: "center",
        paddingHorizontal: SPACING.md,
    },
    modalCard: {
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.xl,
        padding: SPACING.md,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    modalHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingBottom: SPACING.sm,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.surfaceMuted,
    },
    modalTitle: {
        fontSize: FONT_SIZES.lg,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    navBar: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: SPACING.sm,
        marginTop: SPACING.md,
        marginBottom: SPACING.sm,
    },
    navGroup: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: COLORS.surfaceMuted,
        borderRadius: RADIUS.md,
        padding: 3,
        gap: 2,
    },
    navArrowBtn: {
        width: 30,
        height: 30,
        borderRadius: RADIUS.sm,
        backgroundColor: COLORS.surface,
        alignItems: "center",
        justifyContent: "center",
    },
    monthText: {
        minWidth: 86,
        textAlign: "center",
        fontSize: FONT_SIZES.sm,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    yearText: {
        minWidth: 50,
        textAlign: "center",
        fontSize: FONT_SIZES.sm,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    weekdayRow: {
        flexDirection: "row",
        marginTop: SPACING.xs,
        marginBottom: 4,
    },
    daysGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
    },
    gridCell: {
        width: "14.2857%",
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 3,
    },
    weekdayText: {
        fontSize: 11,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    dayCircle: {
        width: 36,
        height: 36,
        borderRadius: RADIUS.pill,
        alignItems: "center",
        justifyContent: "center",
    },
    dayToday: {
        backgroundColor: COLORS.primaryTint,
        borderWidth: 1,
        borderColor: COLORS.primary,
    },
    daySelected: {
        backgroundColor: COLORS.primary,
    },
    dayText: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "600",
        color: COLORS.textPrimary,
    },
    dayTodayText: {
        color: COLORS.primary,
        fontWeight: "800",
    },
    daySelectedText: {
        color: COLORS.textOnPrimary,
        fontWeight: "800",
    },
    modalFooter: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginTop: SPACING.md,
        paddingTop: SPACING.sm,
        borderTopWidth: 1,
        borderTopColor: COLORS.surfaceMuted,
    },
    modalTodayBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        backgroundColor: COLORS.primaryTint,
        paddingHorizontal: SPACING.md,
        paddingVertical: 8,
        borderRadius: RADIUS.pill,
    },
    modalTodayText: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.primary,
    },
    modalClearBtn: {
        backgroundColor: COLORS.surfaceMuted,
        paddingHorizontal: SPACING.md,
        paddingVertical: 8,
        borderRadius: RADIUS.pill,
    },
    modalClearText: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
});
