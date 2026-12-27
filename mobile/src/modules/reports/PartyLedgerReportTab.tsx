import { BookOpen, Phone } from "lucide-react-native";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { AppCard, AppSelect, type ISelectOption } from "@/components/ui";
import { COLORS, FONT_SIZES, RADIUS, SPACING } from "@/constants";
import { ShareReportButton } from "@/modules/reports/ShareReportButton";
import type { IContact, IPartyLedgerResponse } from "@/types";
import { formatDisplayDate, formatRupees, getActiveContactsList } from "@/utils";

interface IPartyLedgerReportTabProps {
    contacts: IContact[];
    selectedContactId: string;
    onSelectContact: (contactId: string) => void;
    data?: IPartyLedgerResponse;
    isLoading: boolean;
    onShare: () => void;
}

const ENTRY_TYPE_COLORS: Record<string, { bg: string; text: string; prefix: string }> = {
    EXPENSE_BILL: { bg: COLORS.dangerTint, text: COLORS.danger, prefix: "-" },
    INCOME_SALE: { bg: COLORS.successTint, text: COLORS.success, prefix: "+" },
    PAYMENT_OUT: { bg: COLORS.infoBlueTint, text: COLORS.infoBlue, prefix: "" },
    PAYMENT_IN: { bg: COLORS.mintGreenTint, text: COLORS.mintGreen, prefix: "+" },
    PARTNER_CASH_OUT: { bg: COLORS.warningTint, text: COLORS.warning, prefix: "" },
    PARTNER_CASH_IN: { bg: COLORS.primaryTint, text: COLORS.primary, prefix: "+" },
    SETTLEMENT_PAID: { bg: COLORS.infoBlueTint, text: COLORS.infoBlue, prefix: "" },
    SETTLEMENT_RECEIVED: { bg: COLORS.successTint, text: COLORS.success, prefix: "+" },
};

export const PartyLedgerReportTab = ({ contacts, selectedContactId, onSelectContact, data, isLoading, onShare }: IPartyLedgerReportTabProps) => {
    const { t } = useTranslation();

    const contactOptions: ISelectOption[] = useMemo(() => {
        const list = getActiveContactsList(contacts, selectedContactId)
            .filter((c) => !c.isSelf)
            .sort((a, b) => a.name.localeCompare(b.name));
        return list.map((c) => ({
            label: c.name,
            value: c.id,
            ...(c.phone ? { subtitle: c.phone } : {}),
            badge: t(`contacts.types.${c.contactType}`),
        }));
    }, [contacts, selectedContactId, t]);

    const sortedEntries = useMemo(() => {
        if (!data?.entries) {
            return [];
        }
        const occurrenceMap = new Map<string, number>();
        return [...data.entries].reverse().map((entry) => {
            const baseKey = `${entry.date}-${entry.entryType}-${entry.description}-${entry.amount}`;
            const occ = (occurrenceMap.get(baseKey) ?? 0) + 1;
            occurrenceMap.set(baseKey, occ);
            return {
                ...entry,
                rowKey: `${baseKey}::${occ}`,
            };
        });
    }, [data?.entries]);

    const summary = data?.summary;
    const hasSupplierData = Boolean(summary && (summary.totalBilledAsSupplier > 0 || summary.paidToSupplier > 0 || summary.pendingToPayParty > 0));
    const hasBuyerData = Boolean(summary && (summary.totalSoldAsBuyer > 0 || summary.receivedFromBuyer > 0 || summary.pendingToReceiveFromParty > 0));
    const hasPartnerData = Boolean(summary && (summary.partnerPaidOutOfPocket > 0 || summary.partnerCollectedCash > 0 || summary.settlementsPaid > 0 || summary.settlementsReceived > 0));

    const netToPay = summary?.pendingToPayParty ?? 0;
    const netToReceive = summary?.pendingToReceiveFromParty ?? 0;

    return (
        <View style={styles.container}>
            <AppSelect
                label={t("reports.selectContactLabel")}
                placeholder={t("reports.selectContactPlaceholder")}
                value={selectedContactId}
                options={contactOptions}
                onChange={onSelectContact}
                searchable
                containerStyle={styles.pickerContainer}
            />

            {!selectedContactId ? (
                <AppCard style={styles.emptyCard}>
                    <View style={styles.emptyIcon}>
                        <BookOpen size={30} color={COLORS.primary} />
                    </View>
                    <Text style={styles.emptyTitle}>{t("reports.ledgerPickTitle")}</Text>
                    <Text style={styles.emptySub}>{t("reports.ledgerPickSub")}</Text>
                </AppCard>
            ) : isLoading ? (
                <View style={styles.loaderWrap}>
                    <ActivityIndicator size="large" color={COLORS.primary} />
                </View>
            ) : data ? (
                <>
                    {/* Contact Summary Header */}
                    <AppCard style={styles.profileCard}>
                        <View style={styles.profileRow}>
                            <View style={styles.avatar}>
                                <Text style={styles.avatarText}>{data.contact.name.charAt(0).toUpperCase()}</Text>
                            </View>
                            <View style={styles.profileCol}>
                                <Text style={styles.profileName} numberOfLines={1}>
                                    {data.contact.name}
                                </Text>
                                <View style={styles.typePill}>
                                    <Text style={styles.typePillText}>{t(`contacts.types.${data.contact.contactType}`)}</Text>
                                </View>
                            </View>
                            {data.contact.phone ? (
                                <Pressable onPress={() => void Linking.openURL(`tel:${data.contact.phone}`)} style={styles.callBtn} hitSlop={8}>
                                    <Phone size={16} color={COLORS.primary} />
                                </Pressable>
                            ) : null}
                        </View>

                        {/* Plain Farmer Verdict Banners */}
                        {netToReceive > 0 ? (
                            <View style={[styles.verdictBanner, { backgroundColor: COLORS.successTint }]}>
                                <Text style={[styles.verdictText, { color: COLORS.success }]}>{t("reports.verdictToReceive", { amount: formatRupees(netToReceive) })}</Text>
                            </View>
                        ) : null}
                        {netToPay > 0 ? (
                            <View style={[styles.verdictBanner, { backgroundColor: COLORS.dangerTint }]}>
                                <Text style={[styles.verdictText, { color: COLORS.danger }]}>{t("reports.verdictToPay", { amount: formatRupees(netToPay) })}</Text>
                            </View>
                        ) : null}
                        {netToReceive === 0 && netToPay === 0 && sortedEntries.length > 0 ? (
                            <View style={[styles.verdictBanner, { backgroundColor: COLORS.primaryTint }]}>
                                <Text style={[styles.verdictText, { color: COLORS.primary }]}>{t("reports.verdictBalanced")}</Text>
                            </View>
                        ) : null}

                        {hasSupplierData && summary ? (
                            <View style={styles.summaryGrid}>
                                <View style={styles.summaryTile}>
                                    <Text style={styles.tileLabel}>{t("reports.supplierBilled")}</Text>
                                    <Text style={styles.tileVal}>{formatRupees(summary.totalBilledAsSupplier)}</Text>
                                </View>
                                <View style={styles.summaryTile}>
                                    <Text style={styles.tileLabel}>{t("reports.supplierPaid")}</Text>
                                    <Text style={[styles.tileVal, { color: COLORS.success }]}>{formatRupees(summary.paidToSupplier)}</Text>
                                </View>
                                <View style={styles.summaryTile}>
                                    <Text style={styles.tileLabel}>{t("reports.supplierPending")}</Text>
                                    <Text style={[styles.tileVal, { color: summary.pendingToPayParty > 0 ? COLORS.danger : COLORS.textPrimary }]}>{formatRupees(summary.pendingToPayParty)}</Text>
                                </View>
                            </View>
                        ) : null}

                        {hasBuyerData && summary ? (
                            <View style={styles.summaryGrid}>
                                <View style={styles.summaryTile}>
                                    <Text style={styles.tileLabel}>{t("reports.buyerSold")}</Text>
                                    <Text style={styles.tileVal}>{formatRupees(summary.totalSoldAsBuyer)}</Text>
                                </View>
                                <View style={styles.summaryTile}>
                                    <Text style={styles.tileLabel}>{t("reports.buyerReceived")}</Text>
                                    <Text style={[styles.tileVal, { color: COLORS.success }]}>{formatRupees(summary.receivedFromBuyer)}</Text>
                                </View>
                                <View style={styles.summaryTile}>
                                    <Text style={styles.tileLabel}>{t("reports.buyerPending")}</Text>
                                    <Text style={[styles.tileVal, { color: summary.pendingToReceiveFromParty > 0 ? COLORS.warning : COLORS.textPrimary }]}>
                                        {formatRupees(summary.pendingToReceiveFromParty)}
                                    </Text>
                                </View>
                            </View>
                        ) : null}

                        {hasPartnerData && summary ? (
                            <View style={styles.partnerMetricsWrap}>
                                {summary.partnerPaidOutOfPocket > 0 ? (
                                    <View style={styles.partnerChip}>
                                        <Text style={styles.partnerChipLabel}>{t("reports.partnerOut")}</Text>
                                        <Text style={styles.partnerChipVal}>{formatRupees(summary.partnerPaidOutOfPocket)}</Text>
                                    </View>
                                ) : null}
                                {summary.partnerCollectedCash > 0 ? (
                                    <View style={styles.partnerChip}>
                                        <Text style={styles.partnerChipLabel}>{t("reports.partnerIn")}</Text>
                                        <Text style={styles.partnerChipVal}>{formatRupees(summary.partnerCollectedCash)}</Text>
                                    </View>
                                ) : null}
                                {summary.settlementsPaid > 0 ? (
                                    <View style={styles.partnerChip}>
                                        <Text style={styles.partnerChipLabel}>{t("reports.settlementPaid")}</Text>
                                        <Text style={styles.partnerChipVal}>{formatRupees(summary.settlementsPaid)}</Text>
                                    </View>
                                ) : null}
                                {summary.settlementsReceived > 0 ? (
                                    <View style={styles.partnerChip}>
                                        <Text style={styles.partnerChipLabel}>{t("reports.settlementRec")}</Text>
                                        <Text style={styles.partnerChipVal}>{formatRupees(summary.settlementsReceived)}</Text>
                                    </View>
                                ) : null}
                            </View>
                        ) : null}
                    </AppCard>

                    {/* Prominent Share Contact Ledger Button */}
                    <ShareReportButton title={t("reports.shareLedgerBtn", { name: data.contact.name })} onPress={onShare} />

                    {/* Passbook Entry List */}
                    <Text style={styles.sectionTitle}>{t("reports.passbookTitle", { count: sortedEntries.length })}</Text>

                    {sortedEntries.length === 0 ? (
                        <AppCard style={styles.emptyCard}>
                            <Text style={styles.emptyTitle}>{t("reports.ledgerEmptyTitle")}</Text>
                            <Text style={styles.emptySub}>{t("reports.ledgerEmptySub")}</Text>
                        </AppCard>
                    ) : (
                        sortedEntries.map((entry) => {
                            const theme = ENTRY_TYPE_COLORS[entry.entryType] || { bg: COLORS.surfaceMuted, text: COLORS.textPrimary, prefix: "" };
                            return (
                                <AppCard key={entry.rowKey} style={styles.entryCard}>
                                    <View style={styles.entryTopRow}>
                                        <View style={[styles.entryTypeBadge, { backgroundColor: theme.bg }]}>
                                            <Text style={[styles.entryTypeText, { color: theme.text }]}>{t(`reports.entryTypes.${entry.entryType}`, { defaultValue: entry.entryType })}</Text>
                                        </View>
                                        <Text style={styles.entryDate}>{formatDisplayDate(entry.date)}</Text>
                                    </View>

                                    <View style={styles.entryBottomRow}>
                                        <Text style={styles.entryDesc} numberOfLines={2}>
                                            {entry.description}
                                        </Text>
                                        <Text style={[styles.entryAmount, { color: theme.text }]}>
                                            {theme.prefix}
                                            {formatRupees(entry.amount)}
                                        </Text>
                                    </View>
                                </AppCard>
                            );
                        })
                    )}
                </>
            ) : null}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        gap: SPACING.md,
    },
    pickerContainer: {
        marginBottom: 0,
    },
    loaderWrap: {
        paddingVertical: SPACING.xxl,
        alignItems: "center",
    },
    emptyCard: {
        alignItems: "center",
        paddingVertical: SPACING.xl,
    },
    emptyIcon: {
        width: 58,
        height: 58,
        borderRadius: RADIUS.xl,
        backgroundColor: COLORS.primaryTint,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: SPACING.md,
    },
    emptyTitle: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
        color: COLORS.textPrimary,
        textAlign: "center",
    },
    emptySub: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.textSecondary,
        textAlign: "center",
        marginTop: SPACING.xs,
    },
    profileCard: {
        padding: SPACING.md,
        gap: SPACING.md,
    },
    profileRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
    },
    avatar: {
        width: 42,
        height: 42,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.primaryTint,
        alignItems: "center",
        justifyContent: "center",
    },
    avatarText: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
        color: COLORS.primary,
    },
    profileCol: {
        flex: 1,
        alignItems: "flex-start",
        gap: 4,
    },
    profileName: {
        fontSize: FONT_SIZES.md + 1,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    typePill: {
        backgroundColor: COLORS.surfaceMuted,
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: RADIUS.pill,
    },
    typePillText: {
        fontSize: 11,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    callBtn: {
        width: 36,
        height: 36,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.primaryTint,
        alignItems: "center",
        justifyContent: "center",
    },
    verdictBanner: {
        borderRadius: RADIUS.md,
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.sm + 2,
        alignItems: "center",
    },
    verdictText: {
        fontSize: FONT_SIZES.sm + 1,
        fontWeight: "800",
        textAlign: "center",
    },
    summaryGrid: {
        flexDirection: "row",
        gap: SPACING.xs,
        paddingTop: SPACING.sm,
        borderTopWidth: 1,
        borderTopColor: COLORS.surfaceMuted,
    },
    summaryTile: {
        flex: 1,
        backgroundColor: COLORS.background,
        borderRadius: RADIUS.sm,
        padding: SPACING.sm,
        gap: 2,
    },
    tileLabel: {
        fontSize: 11,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    tileVal: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    partnerMetricsWrap: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: SPACING.xs,
        paddingTop: SPACING.sm,
        borderTopWidth: 1,
        borderTopColor: COLORS.surfaceMuted,
    },
    partnerChip: {
        backgroundColor: COLORS.surfaceMuted,
        borderRadius: RADIUS.sm,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 6,
        gap: 2,
    },
    partnerChipLabel: {
        fontSize: 11,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    partnerChipVal: {
        fontSize: FONT_SIZES.xs + 1,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    sectionTitle: {
        fontSize: FONT_SIZES.sm + 1,
        fontWeight: "800",
        color: COLORS.textPrimary,
        marginTop: SPACING.xs,
    },
    entryCard: {
        padding: SPACING.md,
        gap: SPACING.xs + 2,
    },
    entryTopRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    entryTypeBadge: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: RADIUS.pill,
    },
    entryTypeText: {
        fontSize: 11,
        fontWeight: "700",
    },
    entryDate: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    entryBottomRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: SPACING.md,
    },
    entryDesc: {
        flex: 1,
        fontSize: FONT_SIZES.sm + 1,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    entryAmount: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
    },
});
