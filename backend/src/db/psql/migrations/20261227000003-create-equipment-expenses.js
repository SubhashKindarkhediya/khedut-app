/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("equipment_expenses", {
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
            equipment_id: {
                type: Sequelize.UUID,
                allowNull: true,
                references: {
                    model: "equipments",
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
            category: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            expense_date: {
                type: Sequelize.DATEONLY,
                allowNull: true,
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
            attachment_urls: {
                type: Sequelize.JSONB,
                allowNull: false,
                defaultValue: [],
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

        await queryInterface.addIndex("equipment_expenses", ["user_id"], {
            name: "idx_eq_expenses_user_id",
        });
        await queryInterface.addIndex("equipment_expenses", ["user_id", "equipment_id"], {
            name: "idx_eq_expenses_user_equipment",
        });
        await queryInterface.addIndex("equipment_expenses", ["user_id", "contact_id"], {
            name: "idx_eq_expenses_user_contact",
        });
        await queryInterface.addIndex("equipment_expenses", ["user_id", "category"], {
            name: "idx_eq_expenses_user_category",
        });
        await queryInterface.addIndex("equipment_expenses", ["user_id", "expense_date"], {
            name: "idx_eq_expenses_user_date",
        });
        await queryInterface.addIndex("equipment_expenses", ["user_id", "payment_status"], {
            name: "idx_eq_expenses_user_pay_status",
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("equipment_expenses");
    },
};
