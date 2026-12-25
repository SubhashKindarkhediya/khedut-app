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
