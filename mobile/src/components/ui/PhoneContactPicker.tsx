import * as Contacts from "expo-contacts/legacy";
import { BookUser, Check, ChevronRight, Phone, Search, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, type StyleProp, StyleSheet, Text, TextInput, View, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { COLORS, FONT_SIZES, RADIUS, SPACING, TOUCH_TARGET } from "../../constants";
import { showErrorToast } from "../../store";
import type { IContact } from "../../types";
import { useKeyboardVisible } from "../../utils";
import { VoiceMicButton } from "./VoiceMicButton";

interface IPhoneBookEntry {
    key: string;
    name: string;
    phone: string;
    displayPhone: string;
    matchedAppContact?: IContact;
}

interface IPhoneContactPickerProps {
    onPick: (picked: { name: string; phone: string }) => void;
    existingContacts?: IContact[];
    onSelectExistingContact?: (contact: IContact) => void;
    variant?: "primary" | "outline";
    style?: StyleProp<ViewStyle>;
}

const normalizePhoneDigits = (raw?: string | null): string => {
    const digits = String(raw || "").replace(/[^0-9]/g, "");
    if (digits.length >= 10) {
        return digits.slice(-10);
    }
    return digits;
};

export const PhoneContactPicker = ({ onPick, existingContacts = [], onSelectExistingContact, variant = "outline", style }: IPhoneContactPickerProps) => {
    const { t } = useTranslation();
    const insets = useSafeAreaInsets();
    const [visible, setVisible] = useState(false);
    const [loading, setLoading] = useState(false);
    const [searchText, setSearchText] = useState("");
    const [entries, setEntries] = useState<IPhoneBookEntry[]>([]);
    const isKeyboardOpen = useKeyboardVisible(visible);

    const existingByPhone = useMemo(() => {
        const map = new Map<string, IContact>();
        for (const c of existingContacts) {
            if (c.isSelf || !c.phone) {
                continue;
            }
            const clean = normalizePhoneDigits(c.phone);
            if (clean && !map.has(clean)) {
                map.set(clean, c);
            }
        }
        return map;
    }, [existingContacts]);

    const handleOpen = async () => {
        try {
            setLoading(true);
            let permission = await Contacts.getPermissionsAsync();
            if (!permission.granted) {
                permission = await Contacts.requestPermissionsAsync();
            }
            if (!permission.granted) {
                if (!permission.canAskAgain) {
                    Alert.alert(t("phoneBook.permissionTitle"), t("phoneBook.permissionMessage"), [
                        { text: t("common.cancel"), style: "cancel" },
                        { text: t("phoneBook.openSettingsBtn"), onPress: () => void Linking.openSettings() },
                    ]);
                } else {
                    showErrorToast(t("phoneBook.permissionMessage"), t("phoneBook.permissionTitle"));
                }
                return;
            }

            const { data } = await Contacts.getContactsAsync({
                fields: [Contacts.Fields.Name, Contacts.Fields.PhoneNumbers],
                sort: Contacts.SortTypes.FirstName,
            });

            const seen = new Set<string>();
            const parsed: IPhoneBookEntry[] = [];

            for (const item of data) {
                const contactName = (item.name || "").trim();
                const phoneList = item.phoneNumbers || [];
                if (!contactName || phoneList.length === 0) {
                    continue;
                }

                for (const pn of phoneList) {
                    const cleanPhone = normalizePhoneDigits(pn.number);
                    if (!cleanPhone || cleanPhone.length < 7) {
                        continue;
                    }
                    const dedupeKey = `${contactName.toLowerCase()}::${cleanPhone}`;
                    if (seen.has(dedupeKey)) {
                        continue;
                    }
                    seen.add(dedupeKey);

                    parsed.push({
                        key: `${item.id || dedupeKey}::${cleanPhone}`,
                        name: contactName,
                        phone: cleanPhone,
                        displayPhone: pn.number || cleanPhone,
                        matchedAppContact: existingByPhone.get(cleanPhone),
                    });
                }
            }

            setEntries(parsed);
            setSearchText("");
            setVisible(true);
        } catch (err) {
            const msg = err instanceof Error && err.message ? err.message : t("phoneBook.permissionMessage");
            showErrorToast(msg);
        } finally {
            setLoading(false);
        }
    };

    const filteredEntries = useMemo(() => {
        const q = searchText.trim().toLowerCase();
        if (!q) {
            return entries;
        }
        const digitsQ = q.replace(/[^0-9]/g, "");
        return entries.filter((entry) => entry.name.toLowerCase().includes(q) || (digitsQ.length > 0 && entry.phone.includes(digitsQ)));
    }, [entries, searchText]);

    const handleSelectEntry = (entry: IPhoneBookEntry) => {
        if (entry.matchedAppContact && onSelectExistingContact) {
            const existing = entry.matchedAppContact;
            Alert.alert(t("phoneBook.alreadyExistsTitle"), t("phoneBook.alreadyExistsSub", { name: existing.name }), [
                {
                    text: t("phoneBook.useAnywayBtn"),
                    onPress: () => {
                        onPick({ name: entry.name, phone: entry.phone });
                        setVisible(false);
                    },
                },
                {
                    text: t("phoneBook.useExistingBtn"),
                    onPress: () => {
                        onSelectExistingContact(existing);
                        setVisible(false);
                    },
                },
            ]);
            return;
        }

        onPick({ name: entry.name, phone: entry.phone });
        setVisible(false);
    };

    const isPrimary = variant === "primary";

    return (
        <>
            <Pressable onPress={() => void handleOpen()} disabled={loading} style={[styles.triggerBtn, isPrimary ? styles.triggerBtnPrimary : styles.triggerBtnOutline, style]}>
                {loading ? (
                    <ActivityIndicator size="small" color={isPrimary ? COLORS.textOnPrimary : COLORS.primary} />
                ) : (
                    <BookUser size={16} color={isPrimary ? COLORS.textOnPrimary : COLORS.primary} />
                )}
                <Text style={[styles.triggerText, isPrimary ? styles.triggerTextPrimary : styles.triggerTextOutline]}>{t("phoneBook.pickBtn")}</Text>
            </Pressable>

            <Modal visible={visible} transparent animationType="slide" onRequestClose={() => setVisible(false)}>
                <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.backdrop}>
                    <Pressable style={StyleSheet.absoluteFill} onPress={() => setVisible(false)} />
                    <View style={[styles.sheet, isKeyboardOpen && [styles.sheetFullScreen, { paddingTop: Math.max(insets.top, SPACING.sm) }]]}>
                        {!isKeyboardOpen ? <View style={styles.dragHandle} /> : null}
                        <View style={styles.header}>
                            <View style={styles.titleCol}>
                                <Text style={styles.title} numberOfLines={1}>
                                    {t("phoneBook.modalTitle")}
                                </Text>
                                <Text style={styles.subtitle}>{t("phoneBook.contactsCount", { count: filteredEntries.length })}</Text>
                            </View>
                            <Pressable onPress={() => setVisible(false)} hitSlop={8} style={styles.closeBtn}>
                                <X size={18} color={COLORS.textSecondary} />
                            </Pressable>
                        </View>

                        <View style={styles.searchBar}>
                            <Search size={17} color={COLORS.textMuted} />
                            <TextInput
                                style={styles.searchInput}
                                value={searchText}
                                onChangeText={setSearchText}
                                placeholder={t("phoneBook.searchPlaceholder")}
                                placeholderTextColor={COLORS.textMuted}
                            />
                            {searchText ? (
                                <Pressable onPress={() => setSearchText("")} hitSlop={8}>
                                    <X size={16} color={COLORS.textMuted} />
                                </Pressable>
                            ) : null}
                            <VoiceMicButton value={searchText} onChangeText={setSearchText} />
                        </View>

                        <FlatList
                            data={filteredEntries}
                            keyExtractor={(item) => item.key}
                            keyboardShouldPersistTaps="handled"
                            showsVerticalScrollIndicator={false}
                            initialNumToRender={20}
                            contentContainerStyle={styles.listContent}
                            renderItem={({ item }) => (
                                <Pressable onPress={() => handleSelectEntry(item)} style={styles.row}>
                                    <View style={[styles.avatar, item.matchedAppContact ? styles.avatarSaved : null]}>
                                        <Text style={[styles.avatarText, item.matchedAppContact ? styles.avatarTextSaved : null]}>{item.name.charAt(0).toUpperCase()}</Text>
                                    </View>
                                    <View style={styles.rowTextCol}>
                                        <Text style={styles.rowName} numberOfLines={1}>
                                            {item.name}
                                        </Text>
                                        <View style={styles.phoneRow}>
                                            <Phone size={12} color={COLORS.textSecondary} />
                                            <Text style={styles.rowPhone}>{item.displayPhone}</Text>
                                        </View>
                                    </View>
                                    {item.matchedAppContact ? (
                                        <View style={styles.savedBadge}>
                                            <Check size={11} color={COLORS.success} />
                                            <Text style={styles.savedBadgeText}>{t("phoneBook.alreadySavedBadge")}</Text>
                                        </View>
                                    ) : null}
                                    <ChevronRight size={16} color={COLORS.textMuted} />
                                </Pressable>
                            )}
                            ListEmptyComponent={
                                <View style={styles.emptyBox}>
                                    <BookUser size={28} color={COLORS.textMuted} />
                                    <Text style={styles.emptyText}>{searchText.trim() ? t("phoneBook.noSearchResults") : t("phoneBook.emptyTitle")}</Text>
                                </View>
                            }
                        />
                    </View>
                </KeyboardAvoidingView>
            </Modal>
        </>
    );
};

const styles = StyleSheet.create({
    triggerBtn: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        alignSelf: "flex-end",
        gap: 6,
        borderWidth: 1,
        borderRadius: RADIUS.md,
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.sm,
        minHeight: 38,
        marginBottom: SPACING.md,
    },
    triggerBtnOutline: {
        backgroundColor: COLORS.primaryTint,
        borderColor: COLORS.primary,
    },
    triggerBtnPrimary: {
        backgroundColor: COLORS.primary,
        borderColor: COLORS.primary,
    },
    triggerText: {
        fontSize: FONT_SIZES.xs + 1,
        fontWeight: "700",
    },
    triggerTextOutline: {
        color: COLORS.primary,
    },
    triggerTextPrimary: {
        color: COLORS.textOnPrimary,
    },
    backdrop: {
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.45)",
        justifyContent: "flex-end",
    },
    sheet: {
        backgroundColor: COLORS.surface,
        borderTopLeftRadius: RADIUS.xl,
        borderTopRightRadius: RADIUS.xl,
        paddingTop: SPACING.sm,
        paddingBottom: SPACING.lg,
        maxHeight: "80%",
    },
    sheetFullScreen: {
        flex: 1,
        maxHeight: "100%",
        borderTopLeftRadius: 0,
        borderTopRightRadius: 0,
    },
    dragHandle: {
        width: 40,
        height: 4,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.border,
        alignSelf: "center",
        marginBottom: SPACING.sm,
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: SPACING.sm,
        paddingHorizontal: SPACING.lg,
        paddingBottom: SPACING.sm,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.surfaceMuted,
    },
    titleCol: {
        flex: 1,
        gap: 2,
    },
    title: {
        fontSize: FONT_SIZES.lg,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    subtitle: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        fontWeight: "600",
    },
    closeBtn: {
        width: 32,
        height: 32,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.surfaceMuted,
        alignItems: "center",
        justifyContent: "center",
    },
    searchBar: {
        minHeight: TOUCH_TARGET.smallHeight,
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
        backgroundColor: COLORS.surfaceMuted,
        borderRadius: RADIUS.md,
        borderWidth: 1,
        borderColor: COLORS.border,
        paddingHorizontal: SPACING.md,
        marginHorizontal: SPACING.lg,
        marginTop: SPACING.md,
        marginBottom: SPACING.xs,
    },
    searchInput: {
        flex: 1,
        fontSize: FONT_SIZES.sm,
        color: COLORS.textPrimary,
    },
    listContent: {
        paddingTop: SPACING.xs,
        paddingBottom: SPACING.md,
    },
    row: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
        paddingHorizontal: SPACING.lg,
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.surfaceMuted,
    },
    avatar: {
        width: 40,
        height: 40,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.primaryTint,
        alignItems: "center",
        justifyContent: "center",
    },
    avatarSaved: {
        backgroundColor: COLORS.successTint,
    },
    avatarText: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.primary,
    },
    avatarTextSaved: {
        color: COLORS.success,
    },
    rowTextCol: {
        flex: 1,
        gap: 3,
    },
    rowName: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    phoneRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
    },
    rowPhone: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        fontWeight: "500",
    },
    savedBadge: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: COLORS.successTint,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: RADIUS.pill,
    },
    savedBadgeText: {
        fontSize: 11,
        fontWeight: "700",
        color: COLORS.success,
    },
    emptyBox: {
        paddingVertical: SPACING.xxl,
        paddingHorizontal: SPACING.lg,
        alignItems: "center",
        gap: SPACING.sm,
    },
    emptyText: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.textMuted,
        textAlign: "center",
    },
});
