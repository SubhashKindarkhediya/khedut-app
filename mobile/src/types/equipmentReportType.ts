import type { COMMON_STATUS, EQUIPMENT_CATEGORY, PAYMENT_MODE, PAYMENT_STATUS, RENTAL_BILLING_UNIT, RENTAL_DRIVER_FEE_TYPE } from "../constants/app";

export interface IEquipmentReportFilterParams {
    farmYearId?: string | null;
    equipmentId?: string;
    partyContactId?: string;
    driverContactId?: string;
    startDate?: string;
    endDate?: string;
}

export interface IEquipmentDashboardSummary {
    farmYear: {
        id: string;
        label: string;
        status: string;
        isCurrent: boolean;
    } | null;
    filters: {
        equipmentId: string | null;
        startDate: string | null;
        endDate: string | null;
    };
    totals: {
        totalRentalIncome: number;
        totalReceivedIncome: number;
        totalPendingReceive: number;
        totalRunningExpense: number;
        totalExpensePaid: number;
        totalExpensePending: number;
        totalDriverTripFees: number;
        totalDriverSalary: number;
        totalDriverCost: number;
        totalAllExpenses: number;
        netProfit: number;
        totalDriverPayoutsGiven: number;
    };
    counts: {
        equipmentsCount: number;
        rentalsCount: number;
        expensesCount: number;
        totalDurationMinutes: number;
        totalHoursWorked: number;
    };
}

export interface IByEquipmentReportItem {
    equipmentId: string;
    name: string;
    category: EQUIPMENT_CATEGORY;
    brandModel?: string | null;
    status: COMMON_STATUS;
    rentalsCount: number;
    attachedTripsCount: number;
    totalDurationMinutes: number;
    totalHoursWorked: number;
    grossIncome: number;
    receivedIncome: number;
    pendingReceive: number;
    runningExpense: number;
    driverTripFees: number;
    driverSalary: number;
    driverCost: number;
    totalExpense: number;
    netProfit: number;
}

export interface IByEquipmentReport {
    items: IByEquipmentReportItem[];
    totals: {
        equipmentsCount: number;
        totalRentalIncome: number;
        totalAllExpenses: number;
        netProfit: number;
    };
}

export interface IEquipmentPartyLedgerItem {
    id: string;
    rentalDate: string;
    workTitle: string;
    equipmentId: string;
    equipmentName: string | null;
    billingUnit: RENTAL_BILLING_UNIT;
    durationMinutes: number | null;
    qty: number | null;
    rate: number | null;
    totalAmount: number;
    receivedAmount: number;
    pendingAmount: number;
    paymentStatus: PAYMENT_STATUS;
}

export interface IEquipmentPartyLedgerRow {
    contactId: string;
    contactName: string;
    phone: string | null;
    village: string | null;
    rentalsCount: number;
    totalBilled: number;
    totalReceived: number;
    totalPending: number;
    items: IEquipmentPartyLedgerItem[];
}

export interface IEquipmentPartyLedgerReport {
    parties: IEquipmentPartyLedgerRow[];
    totals: {
        partiesCount: number;
        totalBilled: number;
        totalReceived: number;
        totalPending: number;
    };
}

export interface IEquipmentDriverTripItem {
    id: string;
    rentalDate: string;
    workTitle: string;
    equipmentName: string | null;
    partyName: string | null;
    totalAmount: number;
    driverFeeType: RENTAL_DRIVER_FEE_TYPE;
    driverFeeAmount: number;
}

export interface IEquipmentDriverSalaryItem {
    id: string;
    expenseDate: string;
    title: string;
    equipmentName: string | null;
    totalAmount: number;
    paidAmount: number;
    pendingAmount: number;
    paymentStatus: PAYMENT_STATUS;
}

export interface IEquipmentDriverPayoutItem {
    id: string;
    paymentDate: string;
    amount: number;
    paymentMode: PAYMENT_MODE;
    referenceNo: string | null;
    notes: string | null;
}

export interface IEquipmentDriverLedgerRow {
    driverContactId: string;
    driverName: string;
    phone: string | null;
    village: string | null;
    tripsCount: number;
    tripFeesEarned: number;
    salaryEarned: number;
    totalEarned: number;
    salaryPaidDirectly: number;
    payoutsGiven: number;
    totalPaid: number;
    balancePayable: number;
    trips: IEquipmentDriverTripItem[];
    salaries: IEquipmentDriverSalaryItem[];
    payouts: IEquipmentDriverPayoutItem[];
}

export interface IEquipmentDriverLedgerReport {
    drivers: IEquipmentDriverLedgerRow[];
    totals: {
        driversCount: number;
        totalEarned: number;
        totalPaid: number;
        totalBalancePayable: number;
    };
}
