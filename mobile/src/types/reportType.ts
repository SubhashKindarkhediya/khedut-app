import type { CONTACT_TYPE, EXPENSE_CATEGORY, EXPENSE_REF_TYPE, FARM_YEAR_STATUS, INCOME_CATEGORY, SEASON_TYPE } from "../constants/app";

export interface IDashboardSummaryResponse {
    farmYear: {
        id: string;
        label: string;
        status: FARM_YEAR_STATUS;
        isCurrent: boolean;
    } | null;
    filters: {
        farmId: string | null;
        seasonType: SEASON_TYPE | null;
        cropId: string | null;
    };
    totals: {
        totalExpenses: number;
        totalPaidExpenses: number;
        totalPendingPay: number;
        totalIncome: number;
        totalReceivedIncome: number;
        totalPendingReceive: number;
        netProfit: number;
        cashSurplus: number;
    };
    counts: {
        farmsCount: number;
        cropsCount: number;
        expensesCount: number;
        incomesCount: number;
    };
}

export interface IPendingPayItem {
    id: string;
    date: string;
    itemName: string;
    category: EXPENSE_CATEGORY;
    farmYearId: string;
    farmId?: string | null;
    refType?: EXPENSE_REF_TYPE | null;
    refId?: string | null;
    totalAmount: number | string;
    paidAmount: number | string;
    pendingAmount: number | string;
}

export interface IPendingReceiveItem {
    id: string;
    date: string;
    title: string;
    category: INCOME_CATEGORY;
    farmYearId: string;
    farmId?: string | null;
    totalAmount: number | string;
    receivedAmount: number | string;
    pendingAmount: number | string;
}

export interface IPendingPartyGroup<TItem> {
    contactId: string | null;
    contactName: string;
    phone: string | null;
    contactType: CONTACT_TYPE | null;
    totalPending: number;
    items: TItem[];
}

export interface IPendingDuesResponse {
    totals: {
        totalToPay: number;
        totalToReceive: number;
        netPendingBalance: number;
    };
    toPay: Array<IPendingPartyGroup<IPendingPayItem>>;
    toReceive: Array<IPendingPartyGroup<IPendingReceiveItem>>;
}

export interface ICropPnlItem {
    cropId: string;
    cropCode: string;
    cropName: string;
    seasonType: SEASON_TYPE;
    areaValue: number;
    areaUnit: string;
    farmId: string;
    farmName: string | null;
    totalExpense: number;
    paidExpense: number;
    pendingExpense: number;
    totalIncome: number;
    receivedIncome: number;
    pendingIncome: number;
    netProfit: number;
    cashSurplus: number;
    profitPerAreaUnit: number | null;
}

export interface IGroupedCropPnlItem {
    groupKey: string;
    cropCode: string;
    cropName: string;
    cropsCount: number;
    totalArea: number | null;
    areaUnit: string;
    farms: string[];
    totalExpense: number;
    totalIncome: number;
    netProfit: number;
}

export interface ICropProfitLossResponse {
    farmYear: { id: string; label: string } | null;
    perCrop: ICropPnlItem[];
    groupedByCropType: IGroupedCropPnlItem[];
    general: {
        expenseCount: number;
        incomeCount: number;
        totalExpense: number;
        totalIncome: number;
        netProfit: number;
    };
    overallTotals: {
        totalExpense: number;
        totalIncome: number;
        netProfit: number;
    };
}

export interface IExpenseBreakdownItem {
    category: EXPENSE_CATEGORY;
    kind: string;
    entryCount: number;
    totalAmount: number;
    paidAmount: number;
    pendingAmount: number;
    percentage: number;
}

export interface IExpenseBreakdownResponse {
    farmYear: { id: string; label: string } | null;
    grandTotal: number;
    breakdown: IExpenseBreakdownItem[];
}

export interface IPartyLedgerEntry {
    date: string;
    entryType: string;
    description: string;
    amount: number;
    status?: string;
}

export interface IPartyLedgerResponse {
    contact: {
        id: string;
        name: string;
        phone: string | null;
        contactType: CONTACT_TYPE;
        isSelf: boolean;
    };
    summary: {
        totalBilledAsSupplier: number;
        paidToSupplier: number;
        pendingToPayParty: number;
        totalSoldAsBuyer: number;
        receivedFromBuyer: number;
        pendingToReceiveFromParty: number;
        partnerPaidOutOfPocket: number;
        partnerCollectedCash: number;
        settlementsPaid: number;
        settlementsReceived: number;
    };
    entries: IPartyLedgerEntry[];
}
