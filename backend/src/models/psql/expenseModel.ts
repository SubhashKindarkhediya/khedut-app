import { DataTypes, Model, type ModelStatic, type Sequelize } from "sequelize";
import {
    ENTRY_SOURCE,
    EXPENSE_ALLOCATION_SCOPE,
    type EXPENSE_CATEGORY,
    type EXPENSE_KIND,
    type EXPENSE_REF_TYPE,
    EXPENSE_SPLIT_MODE,
    type ITEM_UNIT,
    PAYMENT_STATUS,
    PAYMENT_TARGET_TYPE,
} from "../../constants/app";
import type { IExpenseAttributes, IPartnerShareOverrideItem } from "../../interfaces";
import type { TExpenseCreationAttributes } from "../../types";

export class Expense extends Model<IExpenseAttributes, TExpenseCreationAttributes> implements IExpenseAttributes {
    declare id: string;
    declare userId: string;
    declare farmYearId: string;
    declare farmId: string | null;
    declare expenseDate: string;
    declare kind: EXPENSE_KIND;
    declare category: EXPENSE_CATEGORY;
    declare allocationScope: EXPENSE_ALLOCATION_SCOPE;
    declare splitMode: EXPENSE_SPLIT_MODE;
    declare contactId: string | null;
    declare itemName: string;
    declare qty: number | string | null;
    declare unit: ITEM_UNIT | null;
    declare rate: number | string | null;
    declare totalAmount: number | string;
    declare paidAmount: number | string;
    declare pendingAmount: number | string;
    declare paymentStatus: PAYMENT_STATUS;
    declare source: ENTRY_SOURCE;
    declare refType: EXPENSE_REF_TYPE | null;
    declare refId: string | null;
    declare partnerShareOverrides: IPartnerShareOverrideItem[] | null;
    declare attachmentUrl: string | null;
    declare attachmentUrls: string[];
    declare notes: string | null;
    declare createdBy: string | null;
    declare updatedBy: string | null;
    declare deletedBy: string | null;
    declare readonly createdAt: Date;
    declare readonly updatedAt: Date;
    declare readonly deletedAt: Date | null;

    public static associate(db: Record<string, ModelStatic<Model>>): void {
        if (db.User) {
            Expense.belongsTo(db.User, { foreignKey: "userId", as: "user" });
        }
        if (db.FarmYear) {
            Expense.belongsTo(db.FarmYear, { foreignKey: "farmYearId", as: "farmYear" });
        }
        if (db.Farm) {
            Expense.belongsTo(db.Farm, { foreignKey: "farmId", as: "farm" });
        }
        if (db.Contact) {
            Expense.belongsTo(db.Contact, { foreignKey: "contactId", as: "contact" });
        }
        if (db.ExpenseAllocation) {
            Expense.hasMany(db.ExpenseAllocation, { foreignKey: "expenseId", as: "allocations" });
        }
        if (db.Payment) {
            Expense.hasMany(db.Payment, {
                foreignKey: "targetId",
                as: "payments",
                scope: { target_type: PAYMENT_TARGET_TYPE.EXPENSE },
                constraints: false,
            });
        }
    }

    public static addHooks(_db: Record<string, ModelStatic<Model>>): void {
        // Define Expense lifecycle hooks here
    }
}

export const initExpenseModel = (sequelize: Sequelize): typeof Expense => {
    Expense.init(
        {
            id: {
                type: DataTypes.UUID,
                defaultValue: DataTypes.UUIDV4,
                primaryKey: true,
                allowNull: false,
            },
            userId: {
                type: DataTypes.UUID,
                allowNull: true,
                field: "user_id",
            },
            farmYearId: {
                type: DataTypes.UUID,
                allowNull: true,
                field: "farm_year_id",
            },
            farmId: {
                type: DataTypes.UUID,
                allowNull: true,
                field: "farm_id",
            },
            expenseDate: {
                type: DataTypes.DATEONLY,
                allowNull: true,
                field: "expense_date",
            },
            kind: {
                type: DataTypes.STRING,
                allowNull: true,
            },
            category: {
                type: DataTypes.STRING,
                allowNull: true,
            },
            allocationScope: {
                type: DataTypes.STRING,
                allowNull: true,
                defaultValue: EXPENSE_ALLOCATION_SCOPE.SINGLE_CROP,
                field: "allocation_scope",
            },
            splitMode: {
                type: DataTypes.STRING,
                allowNull: true,
                defaultValue: EXPENSE_SPLIT_MODE.FULL,
                field: "split_mode",
            },
            contactId: {
                type: DataTypes.UUID,
                allowNull: true,
                field: "contact_id",
            },
            itemName: {
                type: DataTypes.STRING,
                allowNull: true,
                field: "item_name",
            },
            qty: {
                type: DataTypes.DECIMAL(14, 3),
                allowNull: true,
            },
            unit: {
                type: DataTypes.STRING,
                allowNull: true,
            },
            rate: {
                type: DataTypes.DECIMAL(14, 2),
                allowNull: true,
            },
            totalAmount: {
                type: DataTypes.DECIMAL(14, 2),
                allowNull: true,
                field: "total_amount",
            },
            paidAmount: {
                type: DataTypes.DECIMAL(14, 2),
                allowNull: true,
                defaultValue: 0,
                field: "paid_amount",
            },
            pendingAmount: {
                type: DataTypes.DECIMAL(14, 2),
                allowNull: true,
                defaultValue: 0,
                field: "pending_amount",
            },
            paymentStatus: {
                type: DataTypes.STRING,
                allowNull: true,
                defaultValue: PAYMENT_STATUS.UNPAID,
                field: "payment_status",
            },
            source: {
                type: DataTypes.STRING,
                allowNull: true,
                defaultValue: ENTRY_SOURCE.MANUAL,
            },
            refType: {
                type: DataTypes.STRING,
                allowNull: true,
                field: "ref_type",
            },
            refId: {
                type: DataTypes.STRING,
                allowNull: true,
                field: "ref_id",
            },
            partnerShareOverrides: {
                type: DataTypes.JSONB,
                allowNull: true,
                defaultValue: null,
                field: "partner_share_overrides",
            },
            attachmentUrl: {
                type: DataTypes.STRING,
                allowNull: true,
                field: "attachment_url",
            },
            attachmentUrls: {
                type: DataTypes.JSONB,
                allowNull: false,
                defaultValue: [],
                field: "attachment_urls",
            },
            notes: {
                type: DataTypes.TEXT,
                allowNull: true,
            },
            createdBy: {
                type: DataTypes.STRING,
                allowNull: true,
                field: "created_by",
            },
            updatedBy: {
                type: DataTypes.STRING,
                allowNull: true,
                field: "updated_by",
            },
            deletedBy: {
                type: DataTypes.STRING,
                allowNull: true,
                field: "deleted_by",
            },
        },
        {
            sequelize,
            modelName: "Expense",
            tableName: "expenses",
            timestamps: true,
            paranoid: true,
            underscored: true,
        },
    );

    return Expense;
};

export default initExpenseModel;
