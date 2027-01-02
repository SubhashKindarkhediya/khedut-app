import { ChevronRight, MapPin, Phone, User } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import { ScalePressable } from "@/components/ui";
import { COLORS, COMMON_STATUS, CONTACT_TYPE, FONT_SIZES, RADIUS, SPACING } from "@/constants";
import type { IContact } from "@/types";

interface IContactCardProps {
    contact: IContact;
    onPress: () => void;
}

const CONTACT_BADGE_STYLE_MAP: Record<CONTACT_TYPE, { bg: string; text: string }> = {
    [CONTACT_TYPE.PARTNER]: { bg: COLORS.primaryTint, text: COLORS.primary },
    [CONTACT_TYPE.LANDOWNER]: { bg: COLORS.accentTint, text: COLORS.warning },
    [CONTACT_TYPE.TENANT]: { bg: COLORS.infoBlueTint, text: COLORS.infoBlue },
    [CONTACT_TYPE.SHOP]: { bg: COLORS.infoBlueTint, text: COLORS.infoBlue },
    [CONTACT_TYPE.BUYER]: { bg: COLORS.mintGreenTint, text: COLORS.mintGreen },
    [CONTACT_TYPE.DRIVER]: { bg: COLORS.infoBlueTint, text: COLORS.infoBlue },
    [CONTACT_TYPE.WORKER]: { bg: COLORS.peachTint, text: COLORS.peach },
    [CONTACT_TYPE.OTHER]: { bg: COLORS.surfaceMuted, text: COLORS.textSecondary },
};

export const ContactCard = ({ contact, onPress }: IContactCardProps) => {
    const { t } = useTranslation();
    const badgePalette = CONTACT_BADGE_STYLE_MAP[contact.contactType] || CONTACT_BADGE_STYLE_MAP[CONTACT_TYPE.OTHER];
    const isArchived = contact.status === COMMON_STATUS.INACTIVE;

    return (
        <ScalePressable onPress={onPress} activeScale={0.985}>
            <View style={styles.card}>
                <View style={[styles.avatar, { backgroundColor: badgePalette.bg }]}>
                    <User size={18} color={badgePalette.text} />
                </View>

                <View style={styles.content}>
                    <View style={styles.topRow}>
                        <Text style={styles.name} numberOfLines={1}>
                            {contact.name}
                        </Text>
                        <View style={[styles.typeBadge, { backgroundColor: badgePalette.bg }]}>
                            <Text style={[styles.typeText, { color: badgePalette.text }]}>{t(`contacts.types.${contact.contactType}`)}</Text>
                        </View>
                        {isArchived ? (
                            <View style={[styles.typeBadge, { backgroundColor: COLORS.warningTint }]}>
                                <Text style={[styles.typeText, { color: COLORS.warning }]}>{t("contacts.archivedBadge")}</Text>
                            </View>
                        ) : null}
                    </View>

                    {contact.phone || contact.village ? (
                        <View style={styles.metaRow}>
                            {contact.phone ? (
                                <View style={styles.metaItem}>
                                    <Phone size={11} color={COLORS.textSecondary} />
                                    <Text style={styles.metaText}>{contact.phone}</Text>
                                </View>
                            ) : null}
                            {contact.phone && contact.village ? <Text style={styles.dotSep}>•</Text> : null}
                            {contact.village ? (
                                <View style={styles.metaItem}>
                                    <MapPin size={11} color={COLORS.textSecondary} />
                                    <Text style={styles.metaText} numberOfLines={1}>
                                        {contact.village}
                                    </Text>
                                </View>
                            ) : null}
                        </View>
                    ) : null}
                </View>

                <ChevronRight size={16} color={COLORS.textMuted} />
            </View>
        </ScalePressable>
    );
};

const styles = StyleSheet.create({
    card: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.md + 2,
        paddingHorizontal: SPACING.md - 2,
        paddingVertical: SPACING.sm + 2,
        borderWidth: 1,
        borderColor: COLORS.border,
        marginBottom: SPACING.xs + 3,
        gap: SPACING.sm + 2,
        shadowColor: "#1F2937",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.03,
        shadowRadius: 2,
        elevation: 1,
    },
    avatar: {
        width: 38,
        height: 38,
        borderRadius: RADIUS.pill,
        alignItems: "center",
        justifyContent: "center",
    },
    content: {
        flex: 1,
        gap: 3,
    },
    topRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.xs + 2,
    },
    name: {
        fontSize: FONT_SIZES.md - 1,
        fontWeight: "800",
        color: COLORS.textPrimary,
        flex: 1,
    },
    typeBadge: {
        borderRadius: RADIUS.pill,
        paddingHorizontal: 7,
        paddingVertical: 1.5,
    },
    typeText: {
        fontSize: 10.5,
        fontWeight: "700",
    },
    metaRow: {
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 5,
    },
    metaItem: {
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
        flexShrink: 1,
    },
    dotSep: {
        fontSize: 11,
        color: COLORS.textMuted,
    },
    metaText: {
        fontSize: 11.5,
        color: COLORS.textSecondary,
        fontWeight: "500",
    },
});
