import { PAYMENT_STATUS } from "../constants/app";

export const toPaise = (amount: number | string | null | undefined): number => {
    const numeric = Number(amount ?? 0);
    if (!Number.isFinite(numeric)) {
        return 0;
    }
    return Math.round(Number(numeric.toFixed(4)) * 100);
};

export const fromPaise = (paise: number): number => {
    return Number((paise / 100).toFixed(2));
};

export const computePaymentStatus = (totalPaise: number, paidPaise: number): PAYMENT_STATUS => {
    if (paidPaise <= 0) {
        return PAYMENT_STATUS.UNPAID;
    }
    if (paidPaise >= totalPaise) {
        return PAYMENT_STATUS.PAID;
    }
    return PAYMENT_STATUS.PARTIAL;
};

/**
 * Distributes an integer total (paise or basis points) across items proportionally to positive
 * weights using largest-remainder allocation so the parts always sum strictly to totalUnits.
 */
export const splitIntegerByWeights = (totalUnits: number, weights: number[]): number[] => {
    if (weights.length === 0) {
        return [];
    }

    const sanitizedWeights = weights.map((w) => (Number.isFinite(w) && w > 0 ? w : 0));
    const weightSum = sanitizedWeights.reduce((acc, w) => acc + w, 0);
    const effectiveWeights = weightSum > 0 ? sanitizedWeights : weights.map(() => 1);
    const effectiveSum = effectiveWeights.reduce((acc, w) => acc + w, 0);

    const allocations = effectiveWeights.map((weight, index) => {
        const exact = (totalUnits * weight) / effectiveSum;
        const floored = Math.floor(exact);
        return {
            index,
            floored,
            remainder: exact - floored,
        };
    });

    let remaining = totalUnits - allocations.reduce((acc, item) => acc + item.floored, 0);

    const byRemainderDesc = [...allocations].sort((a, b) => b.remainder - a.remainder || a.index - b.index);
    for (let i = 0; i < remaining; i++) {
        byRemainderDesc[i % byRemainderDesc.length].floored += 1;
    }

    remaining = 0;
    return allocations.map((item) => item.floored + remaining);
};
