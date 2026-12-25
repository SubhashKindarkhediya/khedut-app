import { EXPENSE_ALLOCATION_SCOPE, EXPENSE_SPLIT_MODE } from "../constants";
import type { IExpenseAllocationInputItem } from "../types";

export interface IResolvedAllocationPayload {
    allocationScope: EXPENSE_ALLOCATION_SCOPE;
    splitMode: EXPENSE_SPLIT_MODE;
    cropIds?: string[];
    allocations?: IExpenseAllocationInputItem[];
}

export const resolveCropAllocationPayload = (
    requestedScope: EXPENSE_ALLOCATION_SCOPE,
    requestedSplitMode: EXPENSE_SPLIT_MODE,
    cropIds: string[],
    customAllocations: Record<string, string>,
): IResolvedAllocationPayload => {
    if (requestedScope === EXPENSE_ALLOCATION_SCOPE.GENERAL) {
        return {
            allocationScope: EXPENSE_ALLOCATION_SCOPE.GENERAL,
            splitMode: EXPENSE_SPLIT_MODE.NONE,
        };
    }

    const isMulti = requestedScope === EXPENSE_ALLOCATION_SCOPE.MULTI_CROP && cropIds.length > 1;
    const allocationScope = cropIds.length === 1 ? EXPENSE_ALLOCATION_SCOPE.SINGLE_CROP : EXPENSE_ALLOCATION_SCOPE.MULTI_CROP;
    const splitMode = allocationScope === EXPENSE_ALLOCATION_SCOPE.SINGLE_CROP ? EXPENSE_SPLIT_MODE.FULL : requestedSplitMode;

    if (isMulti && splitMode === EXPENSE_SPLIT_MODE.CUSTOM) {
        return {
            allocationScope,
            splitMode,
            allocations: cropIds.map((cropId) => ({
                cropId,
                allocatedAmount: Number(customAllocations[cropId] || 0),
            })),
        };
    }

    return {
        allocationScope,
        splitMode,
        cropIds,
    };
};
