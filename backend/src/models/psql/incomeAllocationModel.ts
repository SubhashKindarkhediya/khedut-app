import { DataTypes, Model, type ModelStatic, type Sequelize } from "sequelize";
import type { IIncomeAllocationAttributes } from "../../interfaces";
import type { TIncomeAllocationCreationAttributes } from "../../types";

export class IncomeAllocation extends Model<IIncomeAllocationAttributes, TIncomeAllocationCreationAttributes> implements IIncomeAllocationAttributes {
    declare id: string;
    declare userId: string;
    declare incomeId: string;
    declare cropId: string;
    declare farmId: string;
    declare farmYearId: string;
    declare allocatedPct: number | string;
    declare allocatedAmount: number | string;
    declare areaWeight: number | string | null;
    declare createdBy: string | null;
    declare updatedBy: string | null;
    declare deletedBy: string | null;
    declare readonly createdAt: Date;
    declare readonly updatedAt: Date;
    declare readonly deletedAt: Date | null;

    public static associate(db: Record<string, ModelStatic<Model>>): void {
        if (db.Income) {
            IncomeAllocation.belongsTo(db.Income, { foreignKey: "incomeId", as: "income" });
        }
        if (db.Crop) {
            IncomeAllocation.belongsTo(db.Crop, { foreignKey: "cropId", as: "crop" });
        }
        if (db.Farm) {
            IncomeAllocation.belongsTo(db.Farm, { foreignKey: "farmId", as: "farm" });
        }
        if (db.FarmYear) {
            IncomeAllocation.belongsTo(db.FarmYear, { foreignKey: "farmYearId", as: "farmYear" });
        }
    }

    public static addHooks(_db: Record<string, ModelStatic<Model>>): void {
        // Define IncomeAllocation lifecycle hooks here
    }
}

export const initIncomeAllocationModel = (sequelize: Sequelize): typeof IncomeAllocation => {
    IncomeAllocation.init(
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
            incomeId: {
                type: DataTypes.UUID,
                allowNull: true,
                field: "income_id",
            },
            cropId: {
                type: DataTypes.UUID,
                allowNull: true,
                field: "crop_id",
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
            allocatedPct: {
                type: DataTypes.DECIMAL(6, 2),
                allowNull: true,
                field: "allocated_pct",
            },
            allocatedAmount: {
                type: DataTypes.DECIMAL(14, 2),
                allowNull: true,
                field: "allocated_amount",
            },
            areaWeight: {
                type: DataTypes.DECIMAL(12, 3),
                allowNull: true,
                field: "area_weight",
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
            modelName: "IncomeAllocation",
            tableName: "income_allocations",
            timestamps: true,
            paranoid: true,
            underscored: true,
        },
    );

    return IncomeAllocation;
};

export default initIncomeAllocationModel;
