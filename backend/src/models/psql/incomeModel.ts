import { DataTypes, Model, type ModelStatic, type Sequelize } from "sequelize";
import { ENTRY_SOURCE, EXPENSE_ALLOCATION_SCOPE, EXPENSE_SPLIT_MODE, INCOME_CATEGORY, INCOME_KIND, type ITEM_UNIT, PAYMENT_STATUS, PAYMENT_TARGET_TYPE } from "../../constants/app";
import type { IIncomeAttributes, IPartnerShareOverrideItem } from "../../interfaces";
import type { TIncomeCreationAttributes } from "../../types";

export class Income extends Model<IIncomeAttributes, TIncomeCreationAttributes> implements IIncomeAttributes {
    declare id: string;
    declare userId: string;
    declare farmYearId: string;
    declare farmId: string | null;
    declare incomeDate: string;
    declare kind: INCOME_KIND;
    declare category: INCOME_CATEGORY;
    declare allocationScope: EXPENSE_ALLOCATION_SCOPE;
    declare splitMode: EXPENSE_SPLIT_MODE;
    declare contactId: string | null;
    declare title: string;
    declare qty: number | string | null;
    declare unit: ITEM_UNIT | null;
    declare rate: number | string | null;
    declare totalAmount: number | string;
    declare receivedAmount: number | string;
    declare pendingAmount: number | string;
    declare paymentStatus: PAYMENT_STATUS;
    declare source: ENTRY_SOURCE;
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
            Income.belongsTo(db.User, { foreignKey: "userId", as: "user" });
        }
        if (db.FarmYear) {
            Income.belongsTo(db.FarmYear, { foreignKey: "farmYearId", as: "farmYear" });
        }
        if (db.Farm) {
            Income.belongsTo(db.Farm, { foreignKey: "farmId", as: "farm" });
        }
        if (db.Contact) {
            Income.belongsTo(db.Contact, { foreignKey: "contactId", as: "contact" });
        }
        if (db.IncomeAllocation) {
            Income.hasMany(db.IncomeAllocation, { foreignKey: "incomeId", as: "allocations" });
        }
        if (db.Payment) {
            Income.hasMany(db.Payment, {
                foreignKey: "targetId",
                as: "payments",
                scope: { target_type: PAYMENT_TARGET_TYPE.INCOME },
                constraints: false,
            });
        }
    }

    public static addHooks(_db: Record<string, ModelStatic<Model>>): void {
        // Define Income lifecycle hooks here
    }
}

export const initIncomeModel = (sequelize: Sequelize): typeof Income => {
    Income.init(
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
            incomeDate: {
                type: DataTypes.DATEONLY,
                allowNull: true,
                field: "income_date",
            },
            kind: {
                type: DataTypes.STRING,
                allowNull: true,
                defaultValue: INCOME_KIND.CROP_SALE,
            },
            category: {
                type: DataTypes.STRING,
                allowNull: true,
                defaultValue: INCOME_CATEGORY.CROP_SALE,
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
            title: {
                type: DataTypes.STRING,
                allowNull: true,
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
            receivedAmount: {
                type: DataTypes.DECIMAL(14, 2),
                allowNull: true,
                defaultValue: 0,
                field: "received_amount",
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
            modelName: "Income",
            tableName: "incomes",
            timestamps: true,
            paranoid: true,
            underscored: true,
        },
    );

    return Income;
};

export default initIncomeModel;
