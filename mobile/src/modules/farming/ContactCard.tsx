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
    [CONTACT_TYPE.WORKER]: { bg: COLORS.peachTint, text: COLORS.peach },
    [CONTACT_TYPE.OTHER]: { bg: COLORS.surfaceMuted, text: COLORS.textSecondary },
};

export const ContactCard = ({ contact, onPress }: IContactCardProps) => {
    const { t } = useTranslation();
    const badgePalette = CONTACT_BADGE_STYLE_MAP[contact.contactType] || CONTACT_BADGE_STYLE_MAP[CONTACT_TYPE.OTHER];
    const isArchived = contact.status === COMMON_STATUS.INACTIVE;

    return (
        <ScalePressable onPress={onPress} activeScale={0.98}>
            <View style={styles.card}>
                <View style={[styles.avatar, { backgroundColor: badgePalette.bg }]}>
                    <User size={22} color={badgePalette.text} />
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

                    <View style={styles.metaRow}>
                        {contact.phone ? (
                            <View style={styles.metaItem}>
                                <Phone size={12} color={COLORS.textSecondary} />
                                <Text style={styles.metaText}>{contact.phone}</Text>
                            </View>
                        ) : null}
                        {contact.village ? (
                            <View style={styles.metaItem}>
                                <MapPin size={12} color={COLORS.textSecondary} />
                                <Text style={styles.metaText}>{contact.village}</Text>
                            </View>
                        ) : null}
                    </View>
                </View>

                <ChevronRight size={18} color={COLORS.textMuted} />
            </View>
        </ScalePressable>
    );
};

const styles = StyleSheet.create({
    card: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.lg,
        padding: SPACING.md,
        borderWidth: 1,
        borderColor: COLORS.border,
        marginBottom: SPACING.sm + 2,
        gap: SPACING.md,
    },
    avatar: {
        width: 44,
        height: 44,
        borderRadius: RADIUS.pill,
        alignItems: "center",
        justifyContent: "center",
    },
    content: {
        flex: 1,
        gap: SPACING.xs,
    },
    topRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: SPACING.sm,
    },
    name: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.textPrimary,
        flex: 1,
    },
    typeBadge: {
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 2,
    },
    typeText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
    },
    metaRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: SPACING.md,
    },
    metaItem: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
    },
    metaText: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
    },
});
