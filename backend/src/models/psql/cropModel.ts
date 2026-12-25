import { DataTypes, Model, type ModelStatic, type Sequelize } from "sequelize";
import { AREA_UNIT, CROP_STATUS, CROP_TYPE, type SEASON_TYPE } from "../../constants/app";
import type { ICropAttributes } from "../../interfaces";
import type { TCropCreationAttributes } from "../../types";

export class Crop extends Model<ICropAttributes, TCropCreationAttributes> implements ICropAttributes {
    declare id: string;
    declare userId: string;
    declare farmId: string;
    declare farmYearId: string;
    declare seasonType: SEASON_TYPE;
    declare seasons: SEASON_TYPE[];
    declare cropCode: CROP_TYPE;
    declare cropName: string;
    declare variety: string | null;
    declare areaValue: number | string | null;
    declare areaUnit: AREA_UNIT;
    declare sowingDate: string | null;
    declare harvestDate: string | null;
    declare status: CROP_STATUS;
    declare isIntercrop: boolean;
    declare parentCropId: string | null;
    declare notes: string | null;
    declare createdBy: string | null;
    declare updatedBy: string | null;
    declare deletedBy: string | null;
    declare readonly createdAt: Date;
    declare readonly updatedAt: Date;
    declare readonly deletedAt: Date | null;

    public static associate(db: Record<string, ModelStatic<Model>>): void {
        if (db.User) {
            Crop.belongsTo(db.User, { foreignKey: "userId", as: "user" });
        }
        if (db.Farm) {
            Crop.belongsTo(db.Farm, { foreignKey: "farmId", as: "farm" });
        }
        if (db.FarmYear) {
            Crop.belongsTo(db.FarmYear, { foreignKey: "farmYearId", as: "farmYear" });
        }
        Crop.belongsTo(Crop, { foreignKey: "parentCropId", as: "parentCrop" });
    }

    public static addHooks(_db: Record<string, ModelStatic<Model>>): void {
        // Define Crop lifecycle hooks here
    }
}

export const initCropModel = (sequelize: Sequelize): typeof Crop => {
    Crop.init(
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
            farmId: {
                type: DataTypes.UUID,
                allowNull: true,
                field: "farm_id",
            },
            farmYearId: {
                type: DataTypes.UUID,
                allowNull: true,
                field: "farm_year_id",
            },
            seasonType: {
                type: DataTypes.STRING,
                allowNull: true,
                field: "season_type",
            },
            seasons: {
                type: DataTypes.JSONB,
                allowNull: false,
                defaultValue: [],
            },
            cropCode: {
                type: DataTypes.STRING,
                allowNull: true,
                defaultValue: CROP_TYPE.OTHER,
                field: "crop_code",
            },
            cropName: {
                type: DataTypes.STRING,
                allowNull: true,
                field: "crop_name",
            },
            variety: {
                type: DataTypes.STRING,
                allowNull: true,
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
            sowingDate: {
                type: DataTypes.DATEONLY,
                allowNull: true,
                field: "sowing_date",
            },
            harvestDate: {
                type: DataTypes.DATEONLY,
                allowNull: true,
                field: "harvest_date",
            },
            status: {
                type: DataTypes.STRING,
                allowNull: true,
                defaultValue: CROP_STATUS.ACTIVE,
            },
            isIntercrop: {
                type: DataTypes.BOOLEAN,
                allowNull: false,
                defaultValue: false,
                field: "is_intercrop",
            },
            parentCropId: {
                type: DataTypes.UUID,
                allowNull: true,
                field: "parent_crop_id",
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
            modelName: "Crop",
            tableName: "crops",
            timestamps: true,
            paranoid: true,
            underscored: true,
        },
    );

    return Crop;
};

export default initCropModel;
