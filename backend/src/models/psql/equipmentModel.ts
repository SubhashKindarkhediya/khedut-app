import { DataTypes, Model, type ModelStatic, type Sequelize } from "sequelize";
import { COMMON_STATUS, type EQUIPMENT_CATEGORY } from "../../constants/app";
import type { IEquipmentAttributes } from "../../interfaces";
import type { TEquipmentCreationAttributes } from "../../types";

export class Equipment extends Model<IEquipmentAttributes, TEquipmentCreationAttributes> implements IEquipmentAttributes {
    declare id: string;
    declare userId: string;
    declare name: string;
    declare category: EQUIPMENT_CATEGORY;
    declare brandModel: string | null;
    declare notes: string | null;
    declare status: COMMON_STATUS;
    declare createdBy: string | null;
    declare updatedBy: string | null;
    declare deletedBy: string | null;
    declare readonly createdAt: Date;
    declare readonly updatedAt: Date;
    declare readonly deletedAt: Date | null;

    public static associate(db: Record<string, ModelStatic<Model>>): void {
        if (db.User) {
            Equipment.belongsTo(db.User, { foreignKey: "userId", as: "user" });
        }
    }

    public static addHooks(_db: Record<string, ModelStatic<Model>>): void {
        // Define Equipment lifecycle hooks here
    }
}

export const initEquipmentModel = (sequelize: Sequelize): typeof Equipment => {
    Equipment.init(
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
            name: {
                type: DataTypes.STRING,
                allowNull: true,
            },
            category: {
                type: DataTypes.STRING,
                allowNull: true,
            },
            brandModel: {
                type: DataTypes.STRING,
                allowNull: true,
                field: "brand_model",
            },
            notes: {
                type: DataTypes.TEXT,
                allowNull: true,
            },
            status: {
                type: DataTypes.STRING,
                allowNull: true,
                defaultValue: COMMON_STATUS.ACTIVE,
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
            modelName: "Equipment",
            tableName: "equipments",
            timestamps: true,
            paranoid: true,
            underscored: true,
        },
    );

    return Equipment;
};

export default initEquipmentModel;
