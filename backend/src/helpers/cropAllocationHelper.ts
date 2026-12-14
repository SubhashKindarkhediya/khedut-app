import { Op, type Transaction } from "sequelize";
import { EXPENSE_ALLOCATION_SCOPE, EXPENSE_SPLIT_MODE, HTTP_STATUS } from "../constants/app";
import { Crop } from "../models/psql/cropModel";
import { Farm } from "../models/psql/farmModel";
import { FarmYear } from "../models/psql/farmYearModel";
import { ApiError } from "./apiError";
import { fromPaise, splitIntegerByWeights, toPaise } from "./moneyHelper";
import { normalizeOptionalString } from "./utils";

export interface ICropAllocationInputItem {
    cropId: string;
    allocatedAmount?: number;
}

export interface IResolvedCropAllocationRow {
    cropId: string;
    farmId: string;
    farmYearId: string;
    allocatedPct: number;
    allocatedAmount: number;
    areaWeight: number | null;
}

export interface IAllocationErrorMessages {
    INVALID_FARM: string;
    INVALID_FARM_YEAR: string;
    INVALID_CROP: string;
    CROP_YEAR_MISMATCH: string;
    CROPS_REQUIRED: string;
    ALLOCATION_SUM_MISMATCH: string;
    DUPLICATE_CROP_ALLOCATION: string;
    TOTAL_AMOUNT_REQUIRED: string;
}

export const computeExactTotalPaise = (errorMsg: string, totalAmount?: number | string | null, qty?: number | string | null, rate?: number | string | null): number => {
    if (totalAmount !== undefined && totalAmount !== null) {
        const paise = toPaise(totalAmount);
        if (paise <= 0) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, errorMsg);
        }
        return paise;
    }

    if (qty !== undefined && qty !== null && rate !== undefined && rate !== null) {
        const computed = toPaise(Number(qty) * Number(rate));
        if (computed <= 0) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, errorMsg);
        }
        return computed;
    }

    throw new ApiError(HTTP_STATUS.BAD_REQUEST, errorMsg);
};

export const resolveCropAllocationPlan = async (params: {
    ownerUserId: string;
    requestedFarmYearId?: string | null;
    requestedFarmId?: string | null;
    requestedScope?: EXPENSE_ALLOCATION_SCOPE;
    requestedSplitMode?: EXPENSE_SPLIT_MODE;
    cropIds?: string[];
    allocations?: ICropAllocationInputItem[];
    totalPaise: number;
    errorMessages: IAllocationErrorMessages;
    transaction: Transaction;
}): Promise<{
    farmYearId: string;
    farmId: string | null;
    allocationScope: EXPENSE_ALLOCATION_SCOPE;
    splitMode: EXPENSE_SPLIT_MODE;
    rows: IResolvedCropAllocationRow[];
}> => {
    const { errorMessages } = params;
    const hasAllocations = Boolean(params.allocations?.length);
    const hasCropIds = Boolean(params.cropIds?.length);
    const inputCount = hasAllocations ? params.allocations?.length || 0 : params.cropIds?.length || 0;

    let scope = params.requestedScope;
    if (!scope) {
        if (inputCount === 1) {
            scope = EXPENSE_ALLOCATION_SCOPE.SINGLE_CROP;
        } else if (inputCount > 1) {
            scope = EXPENSE_ALLOCATION_SCOPE.MULTI_CROP;
        } else {
            scope = EXPENSE_ALLOCATION_SCOPE.GENERAL;
        }
    }

    if (scope === EXPENSE_ALLOCATION_SCOPE.GENERAL) {
        if (!params.requestedFarmYearId) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, errorMessages.INVALID_FARM_YEAR);
        }
        const farmYear = await FarmYear.findByPk(params.requestedFarmYearId, { transaction: params.transaction });
        if (!farmYear || farmYear.userId !== params.ownerUserId) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, errorMessages.INVALID_FARM_YEAR);
        }

        let resolvedFarmId: string | null = normalizeOptionalString(params.requestedFarmId) ?? null;
        if (resolvedFarmId) {
            const farm = await Farm.findByPk(resolvedFarmId, { transaction: params.transaction });
            if (!farm || farm.userId !== params.ownerUserId) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, errorMessages.INVALID_FARM);
            }
            resolvedFarmId = farm.id;
        }

        return {
            farmYearId: farmYear.id,
            farmId: resolvedFarmId,
            allocationScope: EXPENSE_ALLOCATION_SCOPE.GENERAL,
            splitMode: EXPENSE_SPLIT_MODE.NONE,
            rows: [],
        };
    }

    if (!hasAllocations && !hasCropIds) {
        throw new ApiError(HTTP_STATUS.BAD_REQUEST, errorMessages.CROPS_REQUIRED);
    }

    const requestedItems: ICropAllocationInputItem[] = hasAllocations ? (params.allocations as ICropAllocationInputItem[]) : (params.cropIds as string[]).map((cropId) => ({ cropId }));

    const cropIdsList = requestedItems.map((item) => item.cropId);
    if (new Set(cropIdsList).size !== cropIdsList.length) {
        throw new ApiError(HTTP_STATUS.BAD_REQUEST, errorMessages.DUPLICATE_CROP_ALLOCATION);
    }

    const crops = await Crop.findAll({
        where: {
            id: { [Op.in]: cropIdsList },
            userId: params.ownerUserId,
        },
        transaction: params.transaction,
    });

    if (crops.length !== cropIdsList.length) {
        throw new ApiError(HTTP_STATUS.BAD_REQUEST, errorMessages.INVALID_CROP);
    }

    const cropMap = new Map(crops.map((crop) => [crop.id, crop]));
    const orderedCrops = cropIdsList.map((id) => cropMap.get(id) as Crop);

    const uniqueYears = new Set(orderedCrops.map((crop) => crop.farmYearId));
    if (uniqueYears.size !== 1) {
        throw new ApiError(HTTP_STATUS.BAD_REQUEST, errorMessages.CROP_YEAR_MISMATCH);
    }

    const derivedFarmYearId = orderedCrops[0].farmYearId;
    if (params.requestedFarmYearId && params.requestedFarmYearId !== derivedFarmYearId) {
        throw new ApiError(HTTP_STATUS.BAD_REQUEST, errorMessages.CROP_YEAR_MISMATCH);
    }

    const uniqueFarms = new Set(orderedCrops.map((crop) => crop.farmId));
    const resolvedFarmId = uniqueFarms.size === 1 ? orderedCrops[0].farmId : (normalizeOptionalString(params.requestedFarmId) ?? null);
    if (uniqueFarms.size > 1 && resolvedFarmId) {
        const farm = await Farm.findByPk(resolvedFarmId, { transaction: params.transaction });
        if (!farm || farm.userId !== params.ownerUserId) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, errorMessages.INVALID_FARM);
        }
    }

    const finalScope = orderedCrops.length === 1 ? EXPENSE_ALLOCATION_SCOPE.SINGLE_CROP : EXPENSE_ALLOCATION_SCOPE.MULTI_CROP;
    const allExplicitAmounts = hasAllocations && requestedItems.every((item) => item.allocatedAmount !== undefined && item.allocatedAmount !== null);

    let paiseDistribution: number[];
    let finalSplitMode: EXPENSE_SPLIT_MODE;

    if (allExplicitAmounts) {
        paiseDistribution = requestedItems.map((item) => toPaise(item.allocatedAmount));
        const sumPaise = paiseDistribution.reduce((acc, p) => acc + p, 0);
        if (sumPaise !== params.totalPaise) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, errorMessages.ALLOCATION_SUM_MISMATCH);
        }
        finalSplitMode = orderedCrops.length === 1 ? EXPENSE_SPLIT_MODE.FULL : EXPENSE_SPLIT_MODE.CUSTOM;
    } else if (orderedCrops.length === 1) {
        paiseDistribution = [params.totalPaise];
        finalSplitMode = EXPENSE_SPLIT_MODE.FULL;
    } else if (params.requestedSplitMode === EXPENSE_SPLIT_MODE.EQUAL) {
        paiseDistribution = splitIntegerByWeights(
            params.totalPaise,
            orderedCrops.map(() => 1),
        );
        finalSplitMode = EXPENSE_SPLIT_MODE.EQUAL;
    } else {
        const weights = orderedCrops.map((crop) => (Number(crop.areaValue) > 0 ? Number(crop.areaValue) : 1));
        paiseDistribution = splitIntegerByWeights(params.totalPaise, weights);
        finalSplitMode = EXPENSE_SPLIT_MODE.PROPORTIONAL_AREA;
    }

    const basisPointDistribution = splitIntegerByWeights(10000, paiseDistribution);

    const rows: IResolvedCropAllocationRow[] = orderedCrops.map((crop, idx) => ({
        cropId: crop.id,
        farmId: crop.farmId,
        farmYearId: crop.farmYearId,
        allocatedPct: Number((basisPointDistribution[idx] / 100).toFixed(2)),
        allocatedAmount: fromPaise(paiseDistribution[idx]),
        areaWeight: crop.areaValue !== null && crop.areaValue !== undefined ? Number(crop.areaValue) : null,
    }));

    return {
        farmYearId: derivedFarmYearId,
        farmId: resolvedFarmId,
        allocationScope: finalScope,
        splitMode: finalSplitMode,
        rows,
    };
};
