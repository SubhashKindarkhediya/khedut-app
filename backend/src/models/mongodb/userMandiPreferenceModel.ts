import mongoose, { type Document, Schema } from "mongoose";
import { MANDI_PRICE_UNIT } from "../../constants/app";
import type { IUserMandiPreferenceAttributes } from "../../interfaces";

export interface IUserMandiPreferenceDocument extends Omit<IUserMandiPreferenceAttributes, "id">, Document {}

const userMandiPreferenceSchema = new Schema<IUserMandiPreferenceDocument>(
    {
        userId: {
            type: String,
            required: true,
            trim: true,
        },
        favoriteYardIds: {
            type: [String],
            default: [],
        },
        favoriteCommodityIds: {
            type: [String],
            default: [],
        },
        preferredUnit: {
            type: String,
            enum: Object.values(MANDI_PRICE_UNIT),
            default: MANDI_PRICE_UNIT.MAN,
        },
    },
    {
        timestamps: true,
        collection: "user_mandi_preferences",
    },
);

userMandiPreferenceSchema.index({ userId: 1 }, { unique: true, name: "idx_mandi_pref_user" });

export const UserMandiPreferenceModel = mongoose.model<IUserMandiPreferenceDocument>("UserMandiPreference", userMandiPreferenceSchema);
