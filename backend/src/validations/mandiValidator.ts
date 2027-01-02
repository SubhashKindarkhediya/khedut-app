import Joi from "joi";
import { MANDI_PRICE_UNIT, MANDI_SORT_BY, MANDI_SORT_ORDER, PAGINATION } from "../constants/app";
import { objectIdValidator } from "../helpers/joiCommonValidator";
import { BaseValidator } from "../helpers/joiSchemaBuilder";

const isoDateOnlyRegex = /^\d{4}-\d{2}-\d{2}$/;

const getYardsSchema = Joi.object({
    district: Joi.string().trim().max(80).optional(),
    search: Joi.string().trim().max(100).optional(),
    onlyFavorites: Joi.boolean().optional(),
});

const getYardByIdSchema = Joi.object({
    yardId: objectIdValidator(true),
});

const getCommoditiesSchema = Joi.object({
    category: Joi.string().trim().max(60).optional(),
    search: Joi.string().trim().max(100).optional(),
    onlyFavorites: Joi.boolean().optional(),
});

const getPricesByYardsSchema = Joi.object({
    district: Joi.string().trim().max(80).optional(),
    date: Joi.string().pattern(isoDateOnlyRegex).optional(),
    commodity: Joi.string().trim().max(100).optional(),
    unit: Joi.string()
        .valid(...Object.values(MANDI_PRICE_UNIT))
        .default(MANDI_PRICE_UNIT.MAN),
    search: Joi.string().trim().max(100).optional(),
    page: Joi.number().integer().min(1).default(PAGINATION.DEFAULT_PAGE),
    limit: Joi.number().integer().min(1).max(PAGINATION.MAX_LIMIT).default(25),
});

const getYardPricesSchema = Joi.object({
    yardId: objectIdValidator(true),
    date: Joi.string().pattern(isoDateOnlyRegex).optional(),
    unit: Joi.string()
        .valid(...Object.values(MANDI_PRICE_UNIT))
        .default(MANDI_PRICE_UNIT.MAN),
    search: Joi.string().trim().max(100).optional(),
});

const compareCommoditySchema = Joi.object({
    commodityId: objectIdValidator(true),
    date: Joi.string().pattern(isoDateOnlyRegex).optional(),
    district: Joi.string().trim().max(80).optional(),
    variety: Joi.string().trim().max(100).optional(),
    grade: Joi.string().trim().max(60).optional(),
    unit: Joi.string()
        .valid(...Object.values(MANDI_PRICE_UNIT))
        .default(MANDI_PRICE_UNIT.MAN),
    sortBy: Joi.string()
        .valid(...Object.values(MANDI_SORT_BY))
        .default(MANDI_SORT_BY.MODAL_PRICE),
    sortOrder: Joi.string()
        .valid(...Object.values(MANDI_SORT_ORDER))
        .default(MANDI_SORT_ORDER.DESC),
    page: Joi.number().integer().min(1).default(PAGINATION.DEFAULT_PAGE),
    limit: Joi.number().integer().min(1).max(PAGINATION.MAX_LIMIT).default(30),
});

const getHistorySchema = Joi.object({
    yardId: objectIdValidator(true),
    commodityId: objectIdValidator(true),
    fromDate: Joi.string().pattern(isoDateOnlyRegex).optional(),
    toDate: Joi.string().pattern(isoDateOnlyRegex).optional(),
    variety: Joi.string().trim().max(100).optional(),
    grade: Joi.string().trim().max(60).optional(),
    unit: Joi.string()
        .valid(...Object.values(MANDI_PRICE_UNIT))
        .default(MANDI_PRICE_UNIT.MAN),
});

const getMyCropsPricesSchema = Joi.object({
    unit: Joi.string()
        .valid(...Object.values(MANDI_PRICE_UNIT))
        .optional(),
});

const updatePreferencesSchema = Joi.object({
    preferredUnit: Joi.string()
        .valid(...Object.values(MANDI_PRICE_UNIT))
        .optional(),
    favoriteYardIds: Joi.array().items(objectIdValidator(true)).max(50).optional(),
    favoriteCommodityIds: Joi.array().items(objectIdValidator(true)).max(50).optional(),
}).min(1);

const toggleFavoriteYardSchema = Joi.object({
    yardId: objectIdValidator(true),
});

const toggleFavoriteCommoditySchema = Joi.object({
    commodityId: objectIdValidator(true),
});

const triggerSyncSchema = Joi.object({
    resourceId: Joi.string().trim().max(100).optional(),
    arrivalDate: Joi.string().pattern(isoDateOnlyRegex).optional(),
    backfillDays: Joi.number().integer().min(1).max(30).optional(),
});

const getSyncLogsSchema = Joi.object({
    page: Joi.number().integer().min(1).default(PAGINATION.DEFAULT_PAGE),
    limit: Joi.number().integer().min(1).max(PAGINATION.MAX_LIMIT).default(20),
});

export const mandiValidator = {
    getYardsValidator: BaseValidator.middleware(getYardsSchema),
    getYardByIdValidator: BaseValidator.middleware(getYardByIdSchema),
    getCommoditiesValidator: BaseValidator.middleware(getCommoditiesSchema),
    getPricesByYardsValidator: BaseValidator.middleware(getPricesByYardsSchema),
    getYardPricesValidator: BaseValidator.middleware(getYardPricesSchema),
    compareCommodityValidator: BaseValidator.middleware(compareCommoditySchema),
    getHistoryValidator: BaseValidator.middleware(getHistorySchema),
    getMyCropsPricesValidator: BaseValidator.middleware(getMyCropsPricesSchema),
    updatePreferencesValidator: BaseValidator.middleware(updatePreferencesSchema),
    toggleFavoriteYardValidator: BaseValidator.middleware(toggleFavoriteYardSchema),
    toggleFavoriteCommodityValidator: BaseValidator.middleware(toggleFavoriteCommoditySchema),
    triggerSyncValidator: BaseValidator.middleware(triggerSyncSchema),
    getSyncLogsValidator: BaseValidator.middleware(getSyncLogsSchema),
};
