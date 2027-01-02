import mongoose, { type Document, Schema } from "mongoose";
import { MANDI_DATA_SOURCE } from "../../constants/app";
import type { IMandiPriceAttributes } from "../../interfaces";

export interface IMandiPriceDocument extends Omit<IMandiPriceAttributes, "id">, Document {}

const mandiPriceSchema = new Schema<IMandiPriceDocument>(
    {
        yardId: {
            type: String,
            required: true,
            trim: true,
        },
        commodityId: {
            type: String,
            required: true,
            trim: true,
        },
        variety: {
            type: String,
            required: true,
            trim: true,
            default: "Other",
        },
        normalizedVariety: {
            type: String,
            required: true,
            trim: true,
            uppercase: true,
            default: "OTHER",
        },
        grade: {
            type: String,
            required: true,
            trim: true,
            default: "FAQ",
        },
        normalizedGrade: {
            type: String,
            required: true,
            trim: true,
            uppercase: true,
            default: "FAQ",
        },
        arrivalDate: {
            type: Date,
            required: true,
        },
        arrivalDateStr: {
            type: String,
            required: true,
            trim: true,
        },
        minPricePerQuintal: {
            type: Number,
            required: true,
            min: 0,
        },
        maxPricePerQuintal: {
            type: Number,
            required: true,
            min: 0,
        },
        modalPricePerQuintal: {
            type: Number,
            required: true,
            min: 0,
        },
        arrivalQuantity: {
            type: Number,
            default: null,
            min: 0,
        },
        source: {
            type: String,
            required: true,
            trim: true,
            default: MANDI_DATA_SOURCE.DATA_GOV_AGMARKNET,
        },
        sourceResourceId: {
            type: String,
            required: true,
            trim: true,
        },
        sourceRecordId: {
            type: String,
            trim: true,
            default: null,
        },
        fetchedAt: {
            type: Date,
            required: true,
            default: () => new Date(),
        },
    },
    {
        timestamps: true,
        collection: "mandi_prices",
    },
);

mandiPriceSchema.index({ yardId: 1, commodityId: 1, normalizedVariety: 1, normalizedGrade: 1, arrivalDateStr: 1 }, { unique: true, name: "idx_mandi_price_unique_record" });
mandiPriceSchema.index({ arrivalDateStr: -1, yardId: 1 }, { name: "idx_mandi_price_date_yard" });
mandiPriceSchema.index({ yardId: 1, arrivalDateStr: -1 }, { name: "idx_mandi_price_yard_date" });
mandiPriceSchema.index({ commodityId: 1, arrivalDateStr: -1, modalPricePerQuintal: -1 }, { name: "idx_mandi_price_commodity_date_modal" });
mandiPriceSchema.index({ yardId: 1, commodityId: 1, arrivalDateStr: -1 }, { name: "idx_mandi_price_yard_commodity_date" });

export const MandiPriceModel = mongoose.model<IMandiPriceDocument>("MandiPrice", mandiPriceSchema);
