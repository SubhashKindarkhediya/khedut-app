import { DataTypes, Model, type ModelStatic, type Sequelize } from "sequelize";
import { PAYMENT_MODE } from "../../constants/app";
import type { IPartnerSettlementAttributes } from "../../interfaces";
import type { TPartnerSettlementCreationAttributes } from "../../types";

export class PartnerSettlement extends Model<IPartnerSettlementAttributes, TPartnerSettlementCreationAttributes> implements IPartnerSettlementAttributes {
    declare id: string;
    declare userId: string;
    declare farmYearId: string;
    declare farmId: string;
    declare cropId: string | null;
    declare fromContactId: string;
    declare toContactId: string;
    declare amount: number | string;
    declare settledOn: string;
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
            PartnerSettlement.belongsTo(db.User, { foreignKey: "userId", as: "user" });
        }
        if (db.FarmYear) {
            PartnerSettlement.belongsTo(db.FarmYear, { foreignKey: "farmYearId", as: "farmYear" });
        }
        if (db.Farm) {
            PartnerSettlement.belongsTo(db.Farm, { foreignKey: "farmId", as: "farm" });
        }
        if (db.Crop) {
            PartnerSettlement.belongsTo(db.Crop, { foreignKey: "cropId", as: "crop" });
        }
        if (db.Contact) {
            PartnerSettlement.belongsTo(db.Contact, { foreignKey: "fromContactId", as: "fromContact" });
            PartnerSettlement.belongsTo(db.Contact, { foreignKey: "toContactId", as: "toContact" });
        }
    }

    public static addHooks(_db: Record<string, ModelStatic<Model>>): void {
        // Define PartnerSettlement lifecycle hooks here
    }
}

export const initPartnerSettlementModel = (sequelize: Sequelize): typeof PartnerSettlement => {
    PartnerSettlement.init(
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
            cropId: {
                type: DataTypes.UUID,
                allowNull: true,
                field: "crop_id",
            },
            fromContactId: {
                type: DataTypes.UUID,
                allowNull: true,
                field: "from_contact_id",
            },
            toContactId: {
                type: DataTypes.UUID,
                allowNull: true,
                field: "to_contact_id",
            },
            amount: {
                type: DataTypes.DECIMAL(14, 2),
                allowNull: true,
            },
            settledOn: {
                type: DataTypes.DATEONLY,
                allowNull: true,
                field: "settled_on",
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
            modelName: "PartnerSettlement",
            tableName: "partner_settlements",
            timestamps: true,
            paranoid: true,
            underscored: true,
        },
    );

    return PartnerSettlement;
};

export default initPartnerSettlementModel;
