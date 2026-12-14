import { DataTypes, Model, type ModelStatic, type Sequelize } from "sequelize";
import type { IExpenseAllocationAttributes } from "../../interfaces";
import type { TExpenseAllocationCreationAttributes } from "../../types";

export class ExpenseAllocation extends Model<IExpenseAllocationAttributes, TExpenseAllocationCreationAttributes> implements IExpenseAllocationAttributes {
    declare id: string;
    declare userId: string;
    declare expenseId: string;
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
        if (db.Expense) {
            ExpenseAllocation.belongsTo(db.Expense, { foreignKey: "expenseId", as: "expense" });
        }
        if (db.Crop) {
            ExpenseAllocation.belongsTo(db.Crop, { foreignKey: "cropId", as: "crop" });
        }
        if (db.Farm) {
            ExpenseAllocation.belongsTo(db.Farm, { foreignKey: "farmId", as: "farm" });
        }
        if (db.FarmYear) {
            ExpenseAllocation.belongsTo(db.FarmYear, { foreignKey: "farmYearId", as: "farmYear" });
        }
    }

    public static addHooks(_db: Record<string, ModelStatic<Model>>): void {
        // Define ExpenseAllocation lifecycle hooks here
    }
}

export const initExpenseAllocationModel = (sequelize: Sequelize): typeof ExpenseAllocation => {
    ExpenseAllocation.init(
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
            expenseId: {
                type: DataTypes.UUID,
                allowNull: true,
                field: "expense_id",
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
            modelName: "ExpenseAllocation",
            tableName: "expense_allocations",
            timestamps: true,
            paranoid: true,
            underscored: true,
        },
    );

    return ExpenseAllocation;
};

export default initExpenseAllocationModel;
