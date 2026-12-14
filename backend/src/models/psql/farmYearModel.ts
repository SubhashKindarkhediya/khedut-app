import { DataTypes, Model, type ModelStatic, type Sequelize } from "sequelize";
import { FARM_YEAR_STATUS } from "../../constants/app";
import type { IFarmYearAttributes } from "../../interfaces";
import type { TFarmYearCreationAttributes } from "../../types";

export class FarmYear extends Model<IFarmYearAttributes, TFarmYearCreationAttributes> implements IFarmYearAttributes {
    declare id: string;
    declare userId: string;
    declare label: string;
    declare startDate: string;
    declare endDate: string | null;
    declare isCurrent: boolean;
    declare status: FARM_YEAR_STATUS;
    declare createdBy: string | null;
    declare updatedBy: string | null;
    declare deletedBy: string | null;
    declare readonly createdAt: Date;
    declare readonly updatedAt: Date;
    declare readonly deletedAt: Date | null;

    public static associate(db: Record<string, ModelStatic<Model>>): void {
        if (db.User) {
            FarmYear.belongsTo(db.User, { foreignKey: "userId", as: "user" });
        }
    }

    public static addHooks(_db: Record<string, ModelStatic<Model>>): void {
        // Define FarmYear lifecycle hooks here
    }
}

export const initFarmYearModel = (sequelize: Sequelize): typeof FarmYear => {
    FarmYear.init(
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
            label: {
                type: DataTypes.STRING,
                allowNull: true,
            },
            startDate: {
                type: DataTypes.DATEONLY,
                allowNull: true,
                field: "start_date",
            },
            endDate: {
                type: DataTypes.DATEONLY,
                allowNull: true,
                field: "end_date",
            },
            isCurrent: {
                type: DataTypes.BOOLEAN,
                allowNull: true,
                defaultValue: true,
                field: "is_current",
            },
            status: {
                type: DataTypes.STRING,
                allowNull: true,
                defaultValue: FARM_YEAR_STATUS.OPEN,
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
            modelName: "FarmYear",
            tableName: "farm_years",
            timestamps: true,
            paranoid: true,
            underscored: true,
        },
    );

    return FarmYear;
};

export default initFarmYearModel;
