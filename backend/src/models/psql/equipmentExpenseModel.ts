import { DataTypes, Model, type ModelStatic, type Sequelize } from "sequelize";
import { type EQUIPMENT_EXPENSE_CATEGORY, type ITEM_UNIT, PAYMENT_STATUS, PAYMENT_TARGET_TYPE } from "../../constants/app";
import type { IEquipmentExpenseAttributes } from "../../interfaces";
import type { TEquipmentExpenseCreationAttributes } from "../../types";

export class EquipmentExpense extends Model<IEquipmentExpenseAttributes, TEquipmentExpenseCreationAttributes> implements IEquipmentExpenseAttributes {
    declare id: string;
    declare userId: string;
    declare farmYearId: string | null;
    declare equipmentId: string;
    declare contactId: string | null;
    declare category: EQUIPMENT_EXPENSE_CATEGORY;
    declare expenseDate: string;
    declare title: string;
    declare qty: number | string | null;
    declare unit: ITEM_UNIT | null;
    declare rate: number | string | null;
    declare totalAmount: number | string;
    declare paidAmount: number | string;
    declare pendingAmount: number | string;
    declare paymentStatus: PAYMENT_STATUS;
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
            EquipmentExpense.belongsTo(db.User, { foreignKey: "userId", as: "user" });
        }
        if (db.FarmYear) {
            EquipmentExpense.belongsTo(db.FarmYear, { foreignKey: "farmYearId", as: "farmYear" });
        }
        if (db.Equipment) {
            EquipmentExpense.belongsTo(db.Equipment, { foreignKey: "equipmentId", as: "equipment" });
        }
        if (db.Contact) {
            EquipmentExpense.belongsTo(db.Contact, { foreignKey: "contactId", as: "contact" });
        }
        if (db.Payment) {
            EquipmentExpense.hasMany(db.Payment, {
                foreignKey: "targetId",
                as: "payments",
                scope: { target_type: PAYMENT_TARGET_TYPE.EQUIPMENT_EXPENSE },
                constraints: false,
            });
        }
    }

    public static addHooks(_db: Record<string, ModelStatic<Model>>): void {
        // Define EquipmentExpense lifecycle hooks here
    }
}

export const initEquipmentExpenseModel = (sequelize: Sequelize): typeof EquipmentExpense => {
    EquipmentExpense.init(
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
            equipmentId: {
                type: DataTypes.UUID,
                allowNull: true,
                field: "equipment_id",
            },
            contactId: {
                type: DataTypes.UUID,
                allowNull: true,
                field: "contact_id",
            },
            category: {
                type: DataTypes.STRING,
                allowNull: true,
            },
            expenseDate: {
                type: DataTypes.DATEONLY,
                allowNull: true,
                field: "expense_date",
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
            modelName: "EquipmentExpense",
            tableName: "equipment_expenses",
            timestamps: true,
            paranoid: true,
            underscored: true,
        },
    );

    return EquipmentExpense;
};

export default initEquipmentExpenseModel;
