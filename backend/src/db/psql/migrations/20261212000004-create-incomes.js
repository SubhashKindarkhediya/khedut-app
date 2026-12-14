/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("incomes", {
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
            income_date: {
                type: Sequelize.DATEONLY,
                allowNull: true,
            },
            kind: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            category: {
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
            title: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            qty: {
                type: Sequelize.DECIMAL(14, 3),
                allowNull: true,
            },
            unit: {
                type: Sequelize.STRING,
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
            received_amount: {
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
            source: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            attachment_url: {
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

        await queryInterface.addIndex("incomes", ["user_id", "farm_year_id", "income_date"], {
            name: "idx_incomes_user_year_date",
        });
        await queryInterface.addIndex("incomes", ["user_id", "kind", "category"], {
            name: "idx_incomes_user_kind_category",
        });
        await queryInterface.addIndex("incomes", ["user_id", "contact_id"], {
            name: "idx_incomes_user_contact",
        });
        await queryInterface.addIndex("incomes", ["user_id", "payment_status"], {
            name: "idx_incomes_user_payment_status",
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("incomes");
    },
};
