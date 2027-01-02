import { DataTypes, Model, type ModelStatic, type Sequelize } from "sequelize";
import { type PAYMENT_DIRECTION, PAYMENT_MODE, type PAYMENT_TARGET_TYPE } from "../../constants/app";
import type { IPaymentAttributes } from "../../interfaces";
import type { TPaymentCreationAttributes } from "../../types";

export class Payment extends Model<IPaymentAttributes, TPaymentCreationAttributes> implements IPaymentAttributes {
    declare id: string;
    declare userId: string;
    declare farmYearId: string | null;
    declare direction: PAYMENT_DIRECTION;
    declare targetType: PAYMENT_TARGET_TYPE;
    declare targetId: string;
    declare partnerContactId: string;
    declare counterpartyContactId: string | null;
    declare amount: number | string;
    declare paymentDate: string;
    declare paymentMode: PAYMENT_MODE;
    declare referenceNo: string | null;
    declare notes: string | null;
    declare createdBy: string | null;
    declare updatedBy: string | null;
    declare deletedBy: string | null;
    declare readonly createdAt: Date;
    declare readonly updatedAt: Date;
    declare readonly deletedAt: Date | null;

    public static associate(db: Record<string, ModelStatic<Model>>): void {
        if (db.User) {
            Payment.belongsTo(db.User, { foreignKey: "userId", as: "user" });
        }
        if (db.FarmYear) {
            Payment.belongsTo(db.FarmYear, { foreignKey: "farmYearId", as: "farmYear" });
        }
        if (db.Contact) {
            Payment.belongsTo(db.Contact, { foreignKey: "partnerContactId", as: "partnerContact" });
            Payment.belongsTo(db.Contact, { foreignKey: "counterpartyContactId", as: "counterpartyContact" });
        }
        if (db.Expense) {
            Payment.belongsTo(db.Expense, { foreignKey: "targetId", as: "expense", constraints: false });
        }
        if (db.Income) {
            Payment.belongsTo(db.Income, { foreignKey: "targetId", as: "income", constraints: false });
        }
        if (db.LabourEntry) {
            Payment.belongsTo(db.LabourEntry, { foreignKey: "targetId", as: "labourEntry", constraints: false });
        }
        if (db.EquipmentRental) {
            Payment.belongsTo(db.EquipmentRental, { foreignKey: "targetId", as: "equipmentRental", constraints: false });
        }
        if (db.EquipmentExpense) {
            Payment.belongsTo(db.EquipmentExpense, { foreignKey: "targetId", as: "equipmentExpense", constraints: false });
        }
    }

    public static addHooks(_db: Record<string, ModelStatic<Model>>): void {
        // Define Payment lifecycle hooks here
    }
}

export const initPaymentModel = (sequelize: Sequelize): typeof Payment => {
    Payment.init(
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
            direction: {
                type: DataTypes.STRING,
                allowNull: true,
            },
            targetType: {
                type: DataTypes.STRING,
                allowNull: true,
                field: "target_type",
            },
            targetId: {
                type: DataTypes.UUID,
                allowNull: true,
                field: "target_id",
            },
            partnerContactId: {
                type: DataTypes.UUID,
                allowNull: true,
                field: "partner_contact_id",
            },
            counterpartyContactId: {
                type: DataTypes.UUID,
                allowNull: true,
                field: "counterparty_contact_id",
            },
            amount: {
                type: DataTypes.DECIMAL(14, 2),
                allowNull: true,
            },
            paymentDate: {
                type: DataTypes.DATEONLY,
                allowNull: true,
                field: "payment_date",
            },
            paymentMode: {
                type: DataTypes.STRING,
                allowNull: true,
                defaultValue: PAYMENT_MODE.CASH,
                field: "payment_mode",
            },
            referenceNo: {
                type: DataTypes.STRING,
                allowNull: true,
                field: "reference_no",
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
            modelName: "Payment",
            tableName: "payments",
            timestamps: true,
            paranoid: true,
            underscored: true,
        },
    );

    return Payment;
};

export default initPaymentModel;
