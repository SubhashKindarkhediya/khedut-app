import { DataTypes, Model, type ModelStatic, type Sequelize } from "sequelize";
import { PAYMENT_STATUS, PAYMENT_TARGET_TYPE, type RENTAL_BILLING_UNIT, RENTAL_DRIVER_FEE_TYPE } from "../../constants/app";
import type { IEquipmentRentalAttributes, IPartnerShareOverrideItem } from "../../interfaces";
import type { TEquipmentRentalCreationAttributes } from "../../types";

export class EquipmentRental extends Model<IEquipmentRentalAttributes, TEquipmentRentalCreationAttributes> implements IEquipmentRentalAttributes {
    declare id: string;
    declare userId: string;
    declare farmYearId: string | null;
    declare equipmentId: string;
    declare attachedEquipmentId: string | null;
    declare partyContactId: string;
    declare driverContactId: string | null;
    declare rentalDate: string;
    declare workTitle: string;
    declare village: string | null;
    declare billingUnit: RENTAL_BILLING_UNIT;
    declare durationMinutes: number | null;
    declare qty: number | string | null;
    declare rate: number | string | null;
    declare totalAmount: number | string;
    declare receivedAmount: number | string;
    declare pendingAmount: number | string;
    declare paymentStatus: PAYMENT_STATUS;
    declare driverFeeType: RENTAL_DRIVER_FEE_TYPE;
    declare driverFeeRate: number | string | null;
    declare driverFeeAmount: number | string;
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
            EquipmentRental.belongsTo(db.User, { foreignKey: "userId", as: "user" });
        }
        if (db.FarmYear) {
            EquipmentRental.belongsTo(db.FarmYear, { foreignKey: "farmYearId", as: "farmYear" });
        }
        if (db.Equipment) {
            EquipmentRental.belongsTo(db.Equipment, { foreignKey: "equipmentId", as: "equipment" });
            EquipmentRental.belongsTo(db.Equipment, { foreignKey: "attachedEquipmentId", as: "attachedEquipment" });
        }
        if (db.Contact) {
            EquipmentRental.belongsTo(db.Contact, { foreignKey: "partyContactId", as: "partyContact" });
            EquipmentRental.belongsTo(db.Contact, { foreignKey: "driverContactId", as: "driverContact" });
        }
        if (db.Payment) {
            EquipmentRental.hasMany(db.Payment, {
                foreignKey: "targetId",
                as: "payments",
                scope: { target_type: PAYMENT_TARGET_TYPE.EQUIPMENT_RENTAL },
                constraints: false,
            });
        }
    }

    public static addHooks(_db: Record<string, ModelStatic<Model>>): void {
        // Define EquipmentRental lifecycle hooks here
    }
}

export const initEquipmentRentalModel = (sequelize: Sequelize): typeof EquipmentRental => {
    EquipmentRental.init(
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
            attachedEquipmentId: {
                type: DataTypes.UUID,
                allowNull: true,
                field: "attached_equipment_id",
            },
            partyContactId: {
                type: DataTypes.UUID,
                allowNull: true,
                field: "party_contact_id",
            },
            driverContactId: {
                type: DataTypes.UUID,
                allowNull: true,
                field: "driver_contact_id",
            },
            rentalDate: {
                type: DataTypes.DATEONLY,
                allowNull: true,
                field: "rental_date",
            },
            workTitle: {
                type: DataTypes.STRING,
                allowNull: true,
                field: "work_title",
            },
            village: {
                type: DataTypes.STRING,
                allowNull: true,
            },
            billingUnit: {
                type: DataTypes.STRING,
                allowNull: true,
                field: "billing_unit",
            },
            durationMinutes: {
                type: DataTypes.INTEGER,
                allowNull: true,
                field: "duration_minutes",
            },
            qty: {
                type: DataTypes.DECIMAL(14, 3),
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
            driverFeeType: {
                type: DataTypes.STRING,
                allowNull: true,
                defaultValue: RENTAL_DRIVER_FEE_TYPE.NONE,
                field: "driver_fee_type",
            },
            driverFeeRate: {
                type: DataTypes.DECIMAL(14, 2),
                allowNull: true,
                field: "driver_fee_rate",
            },
            driverFeeAmount: {
                type: DataTypes.DECIMAL(14, 2),
                allowNull: true,
                defaultValue: 0,
                field: "driver_fee_amount",
            },
            partnerShareOverrides: {
                type: DataTypes.JSONB,
                allowNull: true,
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
            modelName: "EquipmentRental",
            tableName: "equipment_rentals",
            timestamps: true,
            paranoid: true,
            underscored: true,
        },
    );

    return EquipmentRental;
};

export default initEquipmentRentalModel;
