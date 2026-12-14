/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("labour_entries", {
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
            expense_id: {
                type: Sequelize.UUID,
                allowNull: true,
                references: {
                    model: "expenses",
                    key: "id",
                },
                onUpdate: "CASCADE",
                onDelete: "SET NULL",
            },
            contact_id: {
                type: Sequelize.UUID,
                allowNull: true,
                references: {
                    model: "contacts",
                    key: "id",
                },
                onUpdate: "CASCADE",
                onDelete: "SET NULL",
            },
            work_date: {
                type: Sequelize.DATEONLY,
                allowNull: true,
            },
            work_title: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            wage_type: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            worker_count: {
                type: Sequelize.INTEGER,
                allowNull: true,
                defaultValue: 1,
            },
            days: {
                type: Sequelize.DECIMAL(8, 2),
                allowNull: true,
            },
            rate: {
                type: Sequelize.DECIMAL(14, 2),
                allowNull: true,
            },
            total_amount: {
                type: Sequelize.DECIMAL(14, 2),
                allowNull: true,
            },
            paid_amount: {
                type: Sequelize.DECIMAL(14, 2),
                allowNull: true,
                defaultValue: 0,
            },
            pending_amount: {
                type: Sequelize.DECIMAL(14, 2),
                allowNull: true,
                defaultValue: 0,
            },
            payment_status: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            allocation_scope: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            split_mode: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            notes: {
                type: Sequelize.TEXT,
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

        await queryInterface.addIndex("labour_entries", ["user_id", "farm_year_id", "work_date"], {
            name: "idx_labour_entries_user_year_date",
        });
        await queryInterface.addIndex("labour_entries", ["user_id", "contact_id"], {
            name: "idx_labour_entries_user_contact",
        });
        await queryInterface.addIndex("labour_entries", ["expense_id"], {
            name: "idx_labour_entries_expense_id",
        });
        await queryInterface.addIndex("labour_entries", ["user_id", "payment_status"], {
            name: "idx_labour_entries_user_payment_status",
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("labour_entries");
    },
};
