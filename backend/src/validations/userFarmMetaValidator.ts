import Joi from "joi";
import { COMMON_STATUS, CONTACT_TYPE, EXPENSE_CATEGORY, LEASE_INSTALLMENT_STATUS, META_APPROVAL_STATUS, META_MEMBER_TYPE, META_RECORD_TYPE } from "../constants/app";
import { enumFieldAlternatives, mobileValidator, objectIdValidator, uuidValidator } from "../helpers/joiCommonValidator";
import { BaseValidator } from "../helpers/joiSchemaBuilder";
import type { TUserFarmMetaCarryForwardPayload, TUserFarmMetaContextQuery, TUserFarmMetaCreatePayload, TUserFarmMetaStatusUpdatePayload, TUserFarmMetaTransferPayload } from "../types";
import { BaseCrudValidator } from "./commandValidator";

const metaDocumentItemSchema = Joi.object({
    title: Joi.string().trim().min(1).max(150).required(),
    documentType: Joi.string().trim().max(80).allow("", null).optional(),
    fileUrl: Joi.string().trim().min(1).max(500).required(),
    uploadedAt: Joi.date().iso().allow(null).optional(),
    notes: Joi.string().trim().max(500).allow("", null).optional(),
});

const leaseInstallmentSchema = Joi.object({
    installmentNo: Joi.number().integer().min(1).required(),
    dueDate: Joi.date().iso().allow("", null).optional(),
    amount: Joi.number().min(0).precision(2).required(),
    paidAmount: Joi.number().min(0).precision(2).default(0),
    status: enumFieldAlternatives(LEASE_INSTALLMENT_STATUS).default(LEASE_INSTALLMENT_STATUS.PENDING),
    notes: Joi.string().trim().max(500).allow("", null).optional(),
});

const leaseDetailsSchema = Joi.object({
    yearlyRent: Joi.number().min(0).precision(2).required(),
    startDate: Joi.date().iso().allow("", null).optional(),
    endDate: Joi.date().iso().allow("", null).optional(),
    installmentsCount: Joi.number().integer().min(1).max(24).default(1),
    installments: Joi.array().items(leaseInstallmentSchema).optional(),
    notes: Joi.string().trim().max(1000).allow("", null).optional(),
});

const categoryExpenseSharesSchema = Joi.object().pattern(Joi.string().valid(...Object.values(EXPENSE_CATEGORY)), Joi.number().min(0).max(100).precision(2));

const userFarmMetaBaseSchema = Joi.object<TUserFarmMetaCreatePayload & { id?: string; memberCode?: string; transferredFromMetaId?: string }>({
    id: objectIdValidator(),
    ownerUserId: uuidValidator(),
    farmId: uuidValidator(),
    farmYearId: uuidValidator().allow("", null),
    contactId: uuidValidator().allow("", null),
    memberUserId: uuidValidator().allow("", null),
    contactName: Joi.string().trim().min(1).max(120).optional(),
    contactPhone: mobileValidator().allow("", null),
    contactCountryCode: Joi.string().trim().min(1).max(5).optional(),
    contactType: enumFieldAlternatives(CONTACT_TYPE),
    contactVillage: Joi.string().trim().max(120).allow("", null).optional(),
    roleCode: Joi.string().trim().max(80).allow("", null).optional(),
    memberType: enumFieldAlternatives(META_MEMBER_TYPE),
    metaType: enumFieldAlternatives(META_RECORD_TYPE),
    isSelfMeta: Joi.boolean().optional(),
    memberCode: Joi.string().trim().max(50).optional(),
    status: enumFieldAlternatives(META_APPROVAL_STATUS),
    isActive: enumFieldAlternatives(COMMON_STATUS),
    expenseSharePct: Joi.number().min(0).max(100).precision(2).optional(),
    incomeSharePct: Joi.number().min(0).max(100).precision(2).optional(),
    categoryExpenseShares: categoryExpenseSharesSchema.optional(),
    allocatedAreaValue: Joi.number().positive().allow(null).optional(),
    cropIds: Joi.array().items(uuidValidator()).unique().allow(null).optional(),
    autoSyncOwnerShare: Joi.boolean().optional(),
    joiningDate: Joi.date().iso().allow(null).optional(),
    endDate: Joi.date().iso().allow(null).optional(),
    transferredFromMetaId: objectIdValidator().allow(null),
    leaseDetails: leaseDetailsSchema.allow(null).optional(),
    documents: Joi.array().items(metaDocumentItemSchema).optional(),
    additionalField: Joi.object().unknown(true).optional(),
});

const statusUpdateSchema = Joi.object<TUserFarmMetaStatusUpdatePayload>({
    id: objectIdValidator(true),
    status: enumFieldAlternatives(META_APPROVAL_STATUS, true),
    isActive: enumFieldAlternatives(COMMON_STATUS),
    joiningDate: Joi.date().iso().allow(null).optional(),
    endDate: Joi.date().iso().allow(null).optional(),
    rejectedDate: Joi.date().iso().allow(null).optional(),
});

const transferSchema = Joi.object<TUserFarmMetaTransferPayload>({
    sourceFarmId: uuidValidator(true),
    sourceFarmYearId: uuidValidator().allow("", null),
    targetFarmId: uuidValidator().optional(),
    targetFarmYearId: uuidValidator(true),
    metaIds: Joi.array().items(objectIdValidator(true)).min(1).optional(),
    markOldLeft: Joi.boolean().default(true),
    targetStatus: enumFieldAlternatives(META_APPROVAL_STATUS).default(META_APPROVAL_STATUS.ACCEPTED),
    resetLeaseInstallments: Joi.boolean().default(true),
});

const carryForwardSchema = Joi.object<TUserFarmMetaCarryForwardPayload>({
    sourceFarmYearId: uuidValidator().allow("", null),
    targetFarmYearId: uuidValidator(true),
    farms: Joi.array()
        .items(
            Joi.object({
                farmId: uuidValidator(true),
                keepOpen: Joi.boolean().required(),
                copyMembers: Joi.boolean().default(true),
            }),
        )
        .min(1)
        .required(),
});

const contextQuerySchema = Joi.object<TUserFarmMetaContextQuery>({
    farmId: uuidValidator(true),
    farmYearId: uuidValidator().allow("", null),
    contactId: uuidValidator().allow("", null),
    memberUserId: uuidValidator().allow("", null),
    memberType: enumFieldAlternatives(META_MEMBER_TYPE),
    metaType: enumFieldAlternatives(META_RECORD_TYPE),
});

class UserFarmMetaCrudValidator extends BaseCrudValidator<TUserFarmMetaCreatePayload & { id?: string; memberCode?: string; transferredFromMetaId?: string }> {
    constructor() {
        super(userFarmMetaBaseSchema, {
            create: {
                required: ["farmId"],
                forbidden: ["id", "memberCode", "transferredFromMetaId"],
                customFields: {
                    memberType: enumFieldAlternatives(META_MEMBER_TYPE).default(META_MEMBER_TYPE.PARTNER),
                    metaType: enumFieldAlternatives(META_RECORD_TYPE).default(META_RECORD_TYPE.MEMBERSHIP),
                    isSelfMeta: Joi.boolean().default(false),
                    status: enumFieldAlternatives(META_APPROVAL_STATUS).default(META_APPROVAL_STATUS.ACCEPTED),
                    isActive: enumFieldAlternatives(COMMON_STATUS).default(COMMON_STATUS.ACTIVE),
                    expenseSharePct: Joi.number().min(0).max(100).precision(2).default(0),
                    incomeSharePct: Joi.number().min(0).max(100).precision(2).default(0),
                },
            },
            update: {
                forbidden: ["ownerUserId", "farmId", "memberCode", "transferredFromMetaId", "contactName", "contactPhone", "contactCountryCode", "contactType", "contactVillage"],
            },
            getAll: {
                singleOrArray: ["id", "ownerUserId", "farmId", "farmYearId", "contactId", "memberUserId", "memberType", "metaType", "status", "isActive", "memberCode"],
            },
            getAllWithPagination: {
                singleOrArray: ["id", "ownerUserId", "farmId", "farmYearId", "contactId", "memberUserId", "memberType", "metaType", "status", "isActive", "memberCode"],
            },
        });
    }

    statusUpdateValidator = BaseValidator.middleware(statusUpdateSchema);
    transferValidator = BaseValidator.middleware(transferSchema);
    carryForwardValidator = BaseValidator.middleware(carryForwardSchema);
    getByUserAndFarmValidator = BaseValidator.middleware(contextQuerySchema);
}

export const userFarmMetaValidator = new UserFarmMetaCrudValidator();
