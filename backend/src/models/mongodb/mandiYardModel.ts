import mongoose, { type Document, Schema } from "mongoose";
import { MANDI_DATA_SOURCE, MANDI_DEFAULT_STATE } from "../../constants/app";
import type { IMandiYardAttributes } from "../../interfaces";

export interface IMandiYardDocument extends Omit<IMandiYardAttributes, "id">, Document {}

const mandiYardSchema = new Schema<IMandiYardDocument>(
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
        district: {
            type: String,
            required: true,
            trim: true,
        },
        normalizedDistrict: {
            type: String,
            required: true,
            trim: true,
            uppercase: true,
        },
        districtGujarati: {
            type: String,
            trim: true,
            default: null,
        },
        state: {
            type: String,
            required: true,
            trim: true,
            default: MANDI_DEFAULT_STATE,
        },
        stateCode: {
            type: String,
            trim: true,
            default: "GJ",
        },
        marketCode: {
            type: String,
            trim: true,
            default: null,
        },
        isActive: {
            type: Boolean,
            default: true,
            index: true,
        },
        source: {
            type: String,
            required: true,
            trim: true,
            default: MANDI_DATA_SOURCE.DATA_GOV_AGMARKNET,
        },
    },
    {
        timestamps: true,
        collection: "mandi_yards",
    },
);

mandiYardSchema.index({ state: 1, normalizedName: 1 }, { unique: true, name: "idx_mandi_yard_state_norm_name" });
mandiYardSchema.index({ state: 1, normalizedDistrict: 1, isActive: 1 }, { name: "idx_mandi_yard_state_district_active" });

export const MandiYardModel = mongoose.model<IMandiYardDocument>("MandiYard", mandiYardSchema);
