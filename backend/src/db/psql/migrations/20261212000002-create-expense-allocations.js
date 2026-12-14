/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("expense_allocations", {
            id: {
                type: Sequelize.UUID,
                defaultValue: Sequelize.UUIDV4,
                primaryKey: true,
                allowNull: false,
            },
            user_id: {
                type: Sequelize.UUID,
                allowNull: true,
                references: {
                    model: "users",
                    key: "id",
                },
                onUpdate: "CASCADE",
                onDelete: "SET NULL",
            },
            expense_id: {
                type: Sequelize.UUID,
                allowNull: true,
                references: {
                    model: "expenses",
                    key: "id",
                },
                onUpdate: "CASCADE",
                onDelete: "CASCADE",
            },
            crop_id: {
                type: Sequelize.UUID,
                allowNull: true,
                references: {
                    model: "crops",
                    key: "id",
                },
                onUpdate: "CASCADE",
                onDelete: "SET NULL",
            },
            farm_id: {
                type: Sequelize.UUID,
                allowNull: true,
                references: {
                    model: "farms",
                    key: "id",
                },
                onUpdate: "CASCADE",
                onDelete: "SET NULL",
            },
            farm_year_id: {
                type: Sequelize.UUID,
                allowNull: true,
                references: {
                    model: "farm_years",
                    key: "id",
                },
                onUpdate: "CASCADE",
                onDelete: "SET NULL",
            },
            allocated_pct: {
                type: Sequelize.DECIMAL(6, 2),
                allowNull: true,
            },
            allocated_amount: {
                type: Sequelize.DECIMAL(14, 2),
                allowNull: true,
            },
            area_weight: {
                type: Sequelize.DECIMAL(12, 3),
                allowNull: true,
            },
            created_by: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            updated_by: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            deleted_by: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            created_at: {
                type: Sequelize.DATE,
                allowNull: true,
                defaultValue: Sequelize.fn("NOW"),
            },
            updated_at: {
                type: Sequelize.DATE,
                allowNull: true,
                defaultValue: Sequelize.fn("NOW"),
            },
            deleted_at: {
                type: Sequelize.DATE,
                allowNull: true,
            },
        });

        await queryInterface.addIndex("expense_allocations", ["expense_id"], {
            name: "idx_expense_allocations_expense_id",
        });
        await queryInterface.addIndex("expense_allocations", ["crop_id"], {
            name: "idx_expense_allocations_crop_id",
        });
        await queryInterface.addIndex("expense_allocations", ["user_id", "farm_id", "farm_year_id"], {
            name: "idx_expense_allocations_user_farm_year",
        });
        await queryInterface.addIndex("expense_allocations", ["expense_id", "crop_id"], {
            name: "idx_expense_allocations_expense_crop_unique",
            unique: true,
            where: {
                deleted_at: null,
            },
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("expense_allocations");
    },
};
