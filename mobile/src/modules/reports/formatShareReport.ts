import type { TFunction } from "i18next";
import type { SEASON_TYPE } from "@/constants";
import type { ICropProfitLossResponse, IExpenseBreakdownResponse, IPartyLedgerResponse } from "@/types";
import { formatDisplayDate, formatRupees } from "@/utils";

const DIVIDER = "━━━━━━━━━━━━━━━━━━";

export const buildCropPnlShareMessage = (
    t: TFunction,
    params: {
        data: ICropProfitLossResponse;
        yearLabel?: string;
        farmLabel: string;
        seasonKey: "ALL" | SEASON_TYPE;
    },
): string => {
    const { data, yearLabel, farmLabel, seasonKey } = params;
    const isOverallProfit = data.overallTotals.netProfit >= 0;
    const lines: string[] = [
        `🌾 *${t("common.appName")} — ${t("reports.tabPnl")}*`,
        ...(yearLabel ? [`📅 ${t("reports.shareYear")}: *${yearLabel}*`] : []),
        `📍 ${t("reports.shareFarm")}: ${farmLabel} • ${t("reports.shareSeason")}: ${t(`crops.seasons.${seasonKey}`)}`,
        DIVIDER,
        `📊 *${t("reports.shareSummaryHeading")}*`,
        `💰 ${t("reports.totalIncomeLabel")}: ${formatRupees(data.overallTotals.totalIncome)}`,
        `💸 ${t("reports.totalExpenseLabel")}: ${formatRupees(data.overallTotals.totalExpense)}`,
        `${isOverallProfit ? "✅" : "❌"} *${isOverallProfit ? t("reports.profitTag") : t("reports.lossTag")}: ${formatRupees(Math.abs(data.overallTotals.netProfit))}*`,
    ];

    if (data.perCrop.length > 0) {
        lines.push(DIVIDER);
        lines.push(`🌱 *${t("reports.shareCropDetailsHeading")}:*`);
        data.perCrop.forEach((c, idx) => {
            const isProfit = c.netProfit >= 0;
            const unitLabel = t(`farms.areaUnits.${c.areaUnit}`, { defaultValue: c.areaUnit });
            const metaParts = [c.farmName, `${c.areaValue} ${unitLabel}`].filter(Boolean).join(" • ");
            lines.push("");
            lines.push(`${idx + 1}. *${c.cropName}* (${metaParts})`);
            lines.push(`   • ${t("reports.totalIncomeLabel")}: ${formatRupees(c.totalIncome)}`);
            lines.push(`   • ${t("reports.totalExpenseLabel")}: ${formatRupees(c.totalExpense)}`);
            lines.push(`   • ${isProfit ? "✅" : "❌"} *${isProfit ? t("reports.profitTag") : t("reports.lossTag")}: ${formatRupees(Math.abs(c.netProfit))}*`);
            if (c.profitPerAreaUnit !== null) {
                const unitTag = c.profitPerAreaUnit >= 0 ? t("reports.profitTag") : t("reports.lossTag");
                lines.push(`   • ${t("reports.perUnitProfit", { unit: unitLabel, tag: unitTag, amount: formatRupees(Math.abs(c.profitPerAreaUnit)) })}`);
            }
        });
    }

    if (data.general.expenseCount > 0 || data.general.incomeCount > 0) {
        lines.push("");
        lines.push(`🏠 *${t("reports.generalTitle")}:*`);
        lines.push(`   • ${t("reports.totalIncomeLabel")}: ${formatRupees(data.general.totalIncome)} | ${t("reports.totalExpenseLabel")}: ${formatRupees(data.general.totalExpense)}`);
    }

    lines.push(DIVIDER);
    lines.push(`📱 _${t("reports.shareFooter")}_`);
    return lines.join("\n");
};

export const buildExpenseBreakdownShareMessage = (
    t: TFunction,
    params: {
        data: IExpenseBreakdownResponse;
        yearLabel?: string;
        farmLabel: string;
        seasonKey: "ALL" | SEASON_TYPE;
    },
): string => {
    const { data, yearLabel, farmLabel, seasonKey } = params;
    const lines: string[] = [
        `🧾 *${t("common.appName")} — ${t("reports.shareExpenseHeading")}*`,
        ...(yearLabel ? [`📅 ${t("reports.shareYear")}: *${yearLabel}*`] : []),
        `📍 ${t("reports.shareFarm")}: ${farmLabel} • ${t("reports.shareSeason")}: ${t(`crops.seasons.${seasonKey}`)}`,
        DIVIDER,
        `💸 *${t("reports.breakdownTotalLabel")}: ${formatRupees(data.grandTotal)}*`,
        DIVIDER,
    ];

    data.breakdown.forEach((item, idx) => {
        const catName = t(`expenses.categories.${item.category}`, { defaultValue: item.category });
        lines.push(`${idx + 1}. *${catName}* — *${formatRupees(item.totalAmount)}* (${item.percentage}%)`);
        if (item.pendingAmount > 0) {
            lines.push(
                `   _(${t("reports.entryCount", { count: item.entryCount })} • ${t("reports.paidLabel")}: ${formatRupees(item.paidAmount)} • ${t("reports.pendingLabel")}: ${formatRupees(item.pendingAmount)})_`,
            );
        } else {
            lines.push(`   _(${t("reports.entryCount", { count: item.entryCount })} • ${t("reports.fullyPaidTag")})_`);
        }
    });

    lines.push(DIVIDER);
    lines.push(`📱 _${t("reports.shareFooter")}_`);
    return lines.join("\n");
};

export const buildPartyLedgerShareMessage = (
    t: TFunction,
    params: {
        data: IPartyLedgerResponse;
        yearLabel?: string;
    },
): string => {
    const { data, yearLabel } = params;
    const s = data.summary;
    const lines: string[] = [
        `📒 *${t("common.appName")} — ${t("reports.shareLedgerHeading")}*`,
        `👤 ${t("contacts.nameLabel").replace(/\s*\*$/, "")}: *${data.contact.name}* (${t(`contacts.types.${data.contact.contactType}`)})`,
        ...(data.contact.phone ? [`📞 ${data.contact.phone}`] : []),
        ...(yearLabel ? [`📅 ${t("reports.shareYear")}: *${yearLabel}*`] : []),
        DIVIDER,
        `📌 *${t("reports.shareSummaryHeading")}:*`,
    ];

    if (s.totalBilledAsSupplier > 0 || s.pendingToPayParty > 0) {
        lines.push(`• ${t("reports.supplierBilled")}: ${formatRupees(s.totalBilledAsSupplier)}`);
        lines.push(`• ${t("reports.supplierPaid")}: ${formatRupees(s.paidToSupplier)}`);
        lines.push(`• ⏳ *${t("reports.supplierPending")}: ${formatRupees(s.pendingToPayParty)}*`);
    }

    if (s.totalSoldAsBuyer > 0 || s.pendingToReceiveFromParty > 0) {
        lines.push(`• ${t("reports.buyerSold")}: ${formatRupees(s.totalSoldAsBuyer)}`);
        lines.push(`• ${t("reports.buyerReceived")}: ${formatRupees(s.receivedFromBuyer)}`);
        lines.push(`• 💰 *${t("reports.buyerPending")}: ${formatRupees(s.pendingToReceiveFromParty)}*`);
    }

    if (s.partnerPaidOutOfPocket > 0 || s.partnerCollectedCash > 0 || s.settlementsPaid > 0 || s.settlementsReceived > 0) {
        if (s.partnerPaidOutOfPocket > 0) lines.push(`• ${t("reports.partnerOut")}: ${formatRupees(s.partnerPaidOutOfPocket)}`);
        if (s.partnerCollectedCash > 0) lines.push(`• ${t("reports.partnerIn")}: ${formatRupees(s.partnerCollectedCash)}`);
        if (s.settlementsPaid > 0) lines.push(`• ${t("reports.settlementPaid")}: ${formatRupees(s.settlementsPaid)}`);
        if (s.settlementsReceived > 0) lines.push(`• ${t("reports.settlementRec")}: ${formatRupees(s.settlementsReceived)}`);
    }

    const recent = [...data.entries].reverse().slice(0, 12);
    if (recent.length > 0) {
        lines.push(DIVIDER);
        lines.push(`📝 *${t("reports.shareRecentEntries")}:*`);
        recent.forEach((e, idx) => {
            const typeText = t(`reports.entryTypes.${e.entryType}`, { defaultValue: e.entryType });
            lines.push(`${idx + 1}. ${formatDisplayDate(e.date)} — ${typeText}`);
            lines.push(`   ${e.description} : *${formatRupees(e.amount)}*`);
        });
    }

    lines.push(DIVIDER);
    lines.push(`📱 _${t("reports.shareFooter")}_`);
    return lines.join("\n");
};
