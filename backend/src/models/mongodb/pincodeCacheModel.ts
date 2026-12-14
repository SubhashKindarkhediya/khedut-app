import mongoose, { type Document, Schema } from "mongoose";
import type { IPincodeCacheAttributes, IPincodeOfficeItem } from "../../interfaces";

export interface IPincodeCacheDocument extends Omit<IPincodeCacheAttributes, "id">, Document {}

const pincodeOfficeSchema = new Schema<IPincodeOfficeItem>(
    {
        name: { type: String, required: true, trim: true },
        type: { type: String, trim: true },
        delivery: { type: Boolean },
        division: { type: String, trim: true },
        latitude: { type: Number, default: null },
        longitude: { type: Number, default: null },
    },
    { _id: false },
);

const pincodeCacheSchema = new Schema<IPincodeCacheDocument>(
    {
        pincode: {
            type: String,
            required: true,
            trim: true,
            unique: true,
            index: true,
        },
        state: {
            type: String,
            required: true,
            trim: true,
        },
        stateCode: {
            type: String,
            trim: true,
            default: null,
        },
        district: {
            type: String,
            required: true,
            trim: true,
        },
        taluka: {
            type: String,
            trim: true,
            default: null,
        },
        villages: {
            type: [pincodeOfficeSchema],
            default: [],
        },
        source: {
            type: String,
            required: true,
            trim: true,
        },
        fetchedAt: {
            type: Date,
            default: () => new Date(),
        },
    },
    {
        timestamps: true,
        collection: "pincode_cache",
    },
);

export const PincodeCacheModel = mongoose.model<IPincodeCacheDocument>("PincodeCache", pincodeCacheSchema);
