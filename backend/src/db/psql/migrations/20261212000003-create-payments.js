/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("payments", {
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
            direction: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            target_type: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            target_id: {
                type: Sequelize.UUID,
                allowNull: true,
            },
            partner_contact_id: {
                type: Sequelize.UUID,
                allowNull: true,
                references: {
                    model: "contacts",
                    key: "id",
                },
                onUpdate: "CASCADE",
                onDelete: "SET NULL",
            },
            counterparty_contact_id: {
                type: Sequelize.UUID,
                allowNull: true,
                references: {
                    model: "contacts",
                    key: "id",
                },
                onUpdate: "CASCADE",
                onDelete: "SET NULL",
            },
            amount: {
                type: Sequelize.DECIMAL(14, 2),
                allowNull: true,
            },
            payment_date: {
                type: Sequelize.DATEONLY,
                allowNull: true,
            },
            payment_mode: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            reference_no: {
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

        await queryInterface.addIndex("payments", ["user_id", "payment_date"], {
            name: "idx_payments_user_date",
        });
        await queryInterface.addIndex("payments", ["target_type", "target_id"], {
            name: "idx_payments_target",
        });
        await queryInterface.addIndex("payments", ["user_id", "partner_contact_id"], {
            name: "idx_payments_user_partner",
        });
        await queryInterface.addIndex("payments", ["user_id", "counterparty_contact_id"], {
            name: "idx_payments_user_counterparty",
        });
        await queryInterface.addIndex("payments", ["user_id", "farm_year_id"], {
            name: "idx_payments_user_farm_year",
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("payments");
    },
};
