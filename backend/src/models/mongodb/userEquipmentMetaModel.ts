import mongoose, { type Document, Schema } from "mongoose";
import { COMMON_STATUS, DRIVER_FEE_TYPE, EQUIPMENT_META_TYPE, RENTAL_BILLING_UNIT } from "../../constants/app";
import type { IUserEquipmentMetaAttributes } from "../../interfaces";

export interface IUserEquipmentMetaDocument extends Omit<IUserEquipmentMetaAttributes, "id">, Document {}

const userEquipmentMetaSchema = new Schema<IUserEquipmentMetaDocument>(
    {
        ownerUserId: {
            type: String,
            required: true,
            trim: true,
            index: true,
        },
        equipmentId: {
            type: String,
            required: true,
            trim: true,
            index: true,
        },
        farmYearId: {
            type: String,
            trim: true,
            default: null,
            index: true,
        },
        metaType: {
            type: String,
            enum: Object.values(EQUIPMENT_META_TYPE),
            required: true,
            index: true,
        },
        contactId: {
            type: String,
            trim: true,
            default: null,
            index: true,
        },
        isPrimary: {
            type: Boolean,
            default: false,
        },
        driverFeeType: {
            type: String,
            enum: Object.values(DRIVER_FEE_TYPE),
            default: DRIVER_FEE_TYPE.NONE,
        },
        driverFeeValue: {
            type: Number,
            default: 0,
            min: 0,
        },
        expenseSharePct: {
            type: Number,
            default: 0,
            min: 0,
            max: 100,
        },
        incomeSharePct: {
            type: Number,
            default: 0,
            min: 0,
            max: 100,
        },
        billingUnit: {
            type: String,
            enum: [...Object.values(RENTAL_BILLING_UNIT), null],
            default: null,
        },
        defaultRate: {
            type: Number,
            default: null,
            min: 0,
        },
        isActive: {
            type: String,
            enum: Object.values(COMMON_STATUS),
            default: COMMON_STATUS.ACTIVE,
            required: true,
        },
        joiningDate: {
            type: Date,
            default: null,
        },
        endDate: {
            type: Date,
            default: null,
        },
        notes: {
            type: String,
            trim: true,
            default: null,
        },
    },
    {
        timestamps: true,
        collection: "user_equipment_meta",
    },
);

userEquipmentMetaSchema.index({ equipmentId: 1, metaType: 1, isActive: 1 }, { name: "idx_uem_equip_meta_active" });
userEquipmentMetaSchema.index({ equipmentId: 1, contactId: 1, metaType: 1 }, { name: "idx_uem_equip_contact_meta" });
userEquipmentMetaSchema.index({ ownerUserId: 1, equipmentId: 1 }, { name: "idx_uem_owner_equip" });

export const UserEquipmentMetaModel = mongoose.model<IUserEquipmentMetaDocument>("UserEquipmentMeta", userEquipmentMetaSchema);
