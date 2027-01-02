import mongoose, { type Document, Schema } from "mongoose";
import { CROP_TYPE } from "../../constants/app";
import type { IMandiCommodityAttributes } from "../../interfaces";

export interface IMandiCommodityDocument extends Omit<IMandiCommodityAttributes, "id">, Document {}

const mandiCommoditySchema = new Schema<IMandiCommodityDocument>(
    {
        name: {
            type: String,
            required: true,
            trim: true,
        },
        normalizedName: {
            type: String,
            required: true,
            trim: true,
            uppercase: true,
        },
        nameGujarati: {
            type: String,
            trim: true,
            default: null,
        },
        category: {
            type: String,
            required: true,
            trim: true,
            default: "OTHER",
        },
        categoryGujarati: {
            type: String,
            trim: true,
            default: "અન્ય",
        },
        cropCode: {
            type: String,
            enum: [...Object.values(CROP_TYPE), null],
            default: null,
        },
        aliases: {
            type: [String],
            default: [],
        },
        sourceCommodityName: {
            type: String,
            required: true,
            trim: true,
        },
        isActive: {
            type: Boolean,
            default: true,
            index: true,
        },
    },
    {
        timestamps: true,
        collection: "mandi_commodities",
    },
);

mandiCommoditySchema.index({ normalizedName: 1 }, { unique: true, name: "idx_mandi_commodity_norm_name" });
mandiCommoditySchema.index({ cropCode: 1, isActive: 1 }, { name: "idx_mandi_commodity_crop_active" });
mandiCommoditySchema.index({ category: 1, isActive: 1 }, { name: "idx_mandi_commodity_cat_active" });
mandiCommoditySchema.index({ aliases: 1 }, { name: "idx_mandi_commodity_aliases" });

export const MandiCommodityModel = mongoose.model<IMandiCommodityDocument>("MandiCommodity", mandiCommoditySchema);
