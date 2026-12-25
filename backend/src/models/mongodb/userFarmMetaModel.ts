import mongoose, { type Document, Schema } from "mongoose";
import { COMMON_STATUS, LEASE_INSTALLMENT_STATUS, META_APPROVAL_STATUS, META_MEMBER_TYPE, META_RECORD_TYPE } from "../../constants/app";
import type { ILeaseDetailsSubDoc, ILeaseInstallmentItem, IUserFarmMetaAttributes, IUserFarmMetaDocumentItem } from "../../interfaces";

export interface IUserFarmMetaDocument extends Omit<IUserFarmMetaAttributes, "id">, Document {}

const userFarmMetaDocumentSchema = new Schema<IUserFarmMetaDocumentItem>(
    {
        title: { type: String, required: true, trim: true },
        documentType: { type: String, trim: true, default: null },
        fileUrl: { type: String, required: true, trim: true },
        uploadedAt: { type: Date, default: () => new Date() },
        notes: { type: String, trim: true, default: null },
    },
    { _id: false },
);

const leaseInstallmentSchema = new Schema<ILeaseInstallmentItem>(
    {
        installmentNo: { type: Number, required: true, min: 1 },
        dueDate: { type: String, trim: true, default: null },
        amount: { type: Number, required: true, min: 0 },
        paidAmount: { type: Number, default: 0, min: 0 },
        status: {
            type: String,
            enum: Object.values(LEASE_INSTALLMENT_STATUS),
            default: LEASE_INSTALLMENT_STATUS.PENDING,
        },
        notes: { type: String, trim: true, default: null },
    },
    { _id: false },
);

const leaseDetailsSchema = new Schema<ILeaseDetailsSubDoc>(
    {
        yearlyRent: { type: Number, required: true, min: 0 },
        startDate: { type: String, trim: true, default: null },
        endDate: { type: String, trim: true, default: null },
        installmentsCount: { type: Number, default: 1, min: 1 },
        installments: { type: [leaseInstallmentSchema], default: [] },
        notes: { type: String, trim: true, default: null },
    },
    { _id: false },
);

const userFarmMetaSchema = new Schema<IUserFarmMetaDocument>(
    {
        ownerUserId: {
            type: String,
            required: true,
            trim: true,
            index: true,
        },
        farmId: {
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
        contactId: {
            type: String,
            trim: true,
            default: null,
            index: true,
        },
        memberUserId: {
            type: String,
            trim: true,
            default: null,
            index: true,
        },
        roleCode: {
            type: String,
            trim: true,
            default: null,
        },
        memberType: {
            type: String,
            enum: Object.values(META_MEMBER_TYPE),
            default: META_MEMBER_TYPE.PARTNER,
            required: true,
        },
        metaType: {
            type: String,
            enum: Object.values(META_RECORD_TYPE),
            default: META_RECORD_TYPE.MEMBERSHIP,
            required: true,
            index: true,
        },
        isSelfMeta: {
            type: Boolean,
            default: false,
        },
        memberCode: {
            type: String,
            trim: true,
            default: null,
            index: true,
        },
        status: {
            type: String,
            enum: Object.values(META_APPROVAL_STATUS),
            default: META_APPROVAL_STATUS.ACCEPTED,
            required: true,
        },
        isActive: {
            type: String,
            enum: Object.values(COMMON_STATUS),
            default: COMMON_STATUS.ACTIVE,
            required: true,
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
        categoryExpenseShares: {
            type: Schema.Types.Mixed,
            default: () => ({}),
        },
        allocatedAreaValue: {
            type: Number,
            default: null,
            min: 0,
        },
        cropIds: {
            type: [String],
            default: () => [],
        },
        joiningDate: {
            type: Date,
            default: null,
        },
        endDate: {
            type: Date,
            default: null,
        },
        rejectedDate: {
            type: Date,
            default: null,
        },
        transferredFromMetaId: {
            type: String,
            trim: true,
            default: null,
        },
        leaseDetails: {
            type: leaseDetailsSchema,
            default: null,
        },
        documents: {
            type: [userFarmMetaDocumentSchema],
            default: [],
        },
        additionalField: {
            type: Schema.Types.Mixed,
            default: () => ({}),
        },
    },
    {
        timestamps: true,
        collection: "user_farm_meta",
    },
);

userFarmMetaSchema.index({ farmId: 1, contactId: 1, memberType: 1, status: 1 }, { name: "idx_ufm_farm_contact_member_status" });
userFarmMetaSchema.index({ farmId: 1, memberUserId: 1, memberType: 1, status: 1 }, { name: "idx_ufm_farm_member_user_status" });
userFarmMetaSchema.index({ farmId: 1, farmYearId: 1, contactId: 1, memberType: 1, metaType: 1 }, { name: "idx_ufm_duplicate_lookup" });
userFarmMetaSchema.index({ ownerUserId: 1, farmYearId: 1, status: 1 }, { name: "idx_ufm_owner_year_status" });

export const UserFarmMetaModel = mongoose.model<IUserFarmMetaDocument>("UserFarmMeta", userFarmMetaSchema);
