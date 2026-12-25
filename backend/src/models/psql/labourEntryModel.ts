import { DataTypes, Model, type ModelStatic, type Sequelize } from "sequelize";
import { EXPENSE_ALLOCATION_SCOPE, EXPENSE_SPLIT_MODE, PAYMENT_STATUS, PAYMENT_TARGET_TYPE, WAGE_TYPE } from "../../constants/app";
import type { ILabourEntryAttributes, IPartnerShareOverrideItem } from "../../interfaces";
import type { TLabourEntryCreationAttributes } from "../../types";

export class LabourEntry extends Model<ILabourEntryAttributes, TLabourEntryCreationAttributes> implements ILabourEntryAttributes {
    declare id: string;
    declare userId: string;
    declare farmYearId: string;
    declare farmId: string | null;
    declare expenseId: string | null;
    declare contactId: string | null;
    declare workDate: string;
    declare workTitle: string;
    declare wageType: WAGE_TYPE;
    declare workerCount: number;
    declare days: number | string | null;
    declare halfDayWorkerCount: number;
    declare halfDayCount: number | string | null;
    declare rate: number | string | null;
    declare totalAmount: number | string;
    declare paidAmount: number | string;
    declare pendingAmount: number | string;
    declare paymentStatus: PAYMENT_STATUS;
    declare allocationScope: EXPENSE_ALLOCATION_SCOPE;
    declare splitMode: EXPENSE_SPLIT_MODE;
    declare partnerShareOverrides: IPartnerShareOverrideItem[] | null;
    declare notes: string | null;
    declare createdBy: string | null;
    declare updatedBy: string | null;
    declare deletedBy: string | null;
    declare readonly createdAt: Date;
    declare readonly updatedAt: Date;
    declare readonly deletedAt: Date | null;

    public static associate(db: Record<string, ModelStatic<Model>>): void {
        if (db.User) {
            LabourEntry.belongsTo(db.User, { foreignKey: "userId", as: "user" });
        }
        if (db.FarmYear) {
            LabourEntry.belongsTo(db.FarmYear, { foreignKey: "farmYearId", as: "farmYear" });
        }
        if (db.Farm) {
            LabourEntry.belongsTo(db.Farm, { foreignKey: "farmId", as: "farm" });
        }
        if (db.Contact) {
            LabourEntry.belongsTo(db.Contact, { foreignKey: "contactId", as: "contact" });
        }
        if (db.Expense) {
            LabourEntry.belongsTo(db.Expense, { foreignKey: "expenseId", as: "expense" });
        }
        if (db.Payment) {
            LabourEntry.hasMany(db.Payment, {
                foreignKey: "targetId",
                as: "payments",
                scope: { target_type: PAYMENT_TARGET_TYPE.LABOUR_ENTRY },
                constraints: false,
            });
        }
    }

    public static addHooks(_db: Record<string, ModelStatic<Model>>): void {
        // Define LabourEntry lifecycle hooks here
    }
}

export const initLabourEntryModel = (sequelize: Sequelize): typeof LabourEntry => {
    LabourEntry.init(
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
            expenseId: {
                type: DataTypes.UUID,
                allowNull: true,
                field: "expense_id",
            },
            contactId: {
                type: DataTypes.UUID,
                allowNull: true,
                field: "contact_id",
            },
            workDate: {
                type: DataTypes.DATEONLY,
                allowNull: true,
                field: "work_date",
            },
            workTitle: {
                type: DataTypes.STRING,
                allowNull: true,
                field: "work_title",
            },
            wageType: {
                type: DataTypes.STRING,
                allowNull: true,
                defaultValue: WAGE_TYPE.DAILY,
                field: "wage_type",
            },
            workerCount: {
                type: DataTypes.INTEGER,
                allowNull: true,
                defaultValue: 1,
                field: "worker_count",
            },
            days: {
                type: DataTypes.DECIMAL(8, 2),
                allowNull: true,
            },
            halfDayWorkerCount: {
                type: DataTypes.INTEGER,
                allowNull: false,
                defaultValue: 0,
                field: "half_day_worker_count",
            },
            halfDayCount: {
                type: DataTypes.DECIMAL(8, 2),
                allowNull: true,
                defaultValue: 0,
                field: "half_day_count",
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
            partnerShareOverrides: {
                type: DataTypes.JSONB,
                allowNull: true,
                defaultValue: null,
                field: "partner_share_overrides",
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
            modelName: "LabourEntry",
            tableName: "labour_entries",
            timestamps: true,
            paranoid: true,
            underscored: true,
        },
    );

    return LabourEntry;
};

export default initLabourEntryModel;
