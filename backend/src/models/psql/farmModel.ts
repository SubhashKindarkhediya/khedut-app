import { DataTypes, Model, type ModelStatic, type Sequelize } from "sequelize";
import { AREA_UNIT, COMMON_STATUS, LAND_TYPE } from "../../constants/app";
import type { IFarmAttributes } from "../../interfaces";
import type { TFarmCreationAttributes } from "../../types";

export class Farm extends Model<IFarmAttributes, TFarmCreationAttributes> implements IFarmAttributes {
    declare id: string;
    declare userId: string;
    declare name: string;
    declare landType: LAND_TYPE;
    declare areaValue: number | string;
    declare areaUnit: AREA_UNIT;
    declare pincode: string | null;
    declare state: string | null;
    declare district: string | null;
    declare taluka: string | null;
    declare village: string | null;
    declare surveyNo: string | null;
    declare khataNo: string | null;
    declare notes: string | null;
    declare closedFarmYearIds: string[];
    declare status: COMMON_STATUS;
    declare createdBy: string | null;
    declare updatedBy: string | null;
    declare deletedBy: string | null;
    declare readonly createdAt: Date;
    declare readonly updatedAt: Date;
    declare readonly deletedAt: Date | null;

    public static associate(db: Record<string, ModelStatic<Model>>): void {
        if (db.User) {
            Farm.belongsTo(db.User, { foreignKey: "userId", as: "user" });
        }
    }

    public static addHooks(_db: Record<string, ModelStatic<Model>>): void {
        // Define Farm lifecycle hooks here
    }
}

export const initFarmModel = (sequelize: Sequelize): typeof Farm => {
    Farm.init(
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
            landType: {
                type: DataTypes.STRING,
                allowNull: true,
                defaultValue: LAND_TYPE.OWN,
                field: "land_type",
            },
            areaValue: {
                type: DataTypes.DECIMAL(12, 3),
                allowNull: true,
                field: "area_value",
            },
            areaUnit: {
                type: DataTypes.STRING,
                allowNull: true,
                defaultValue: AREA_UNIT.VIGHA,
                field: "area_unit",
            },
            pincode: {
                type: DataTypes.STRING,
                allowNull: true,
            },
            state: {
                type: DataTypes.STRING,
                allowNull: true,
            },
            district: {
                type: DataTypes.STRING,
                allowNull: true,
            },
            taluka: {
                type: DataTypes.STRING,
                allowNull: true,
            },
            village: {
                type: DataTypes.STRING,
                allowNull: true,
            },
            surveyNo: {
                type: DataTypes.STRING,
                allowNull: true,
                field: "survey_no",
            },
            khataNo: {
                type: DataTypes.STRING,
                allowNull: true,
                field: "khata_no",
            },
            notes: {
                type: DataTypes.TEXT,
                allowNull: true,
            },
            closedFarmYearIds: {
                type: DataTypes.JSONB,
                allowNull: false,
                defaultValue: [],
                field: "closed_farm_year_ids",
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
            modelName: "Farm",
            tableName: "farms",
            timestamps: true,
            paranoid: true,
            underscored: true,
        },
    );

    return Farm;
};

export default initFarmModel;
