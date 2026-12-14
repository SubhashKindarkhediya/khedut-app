/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("partner_settlements", {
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
            from_contact_id: {
                type: Sequelize.UUID,
                allowNull: true,
                references: {
                    model: "contacts",
                    key: "id",
                },
                onUpdate: "CASCADE",
                onDelete: "SET NULL",
            },
            to_contact_id: {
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
            settled_on: {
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

        await queryInterface.addIndex("partner_settlements", ["user_id", "farm_id", "farm_year_id"], {
            name: "idx_partner_settlements_user_farm_year",
        });
        await queryInterface.addIndex("partner_settlements", ["crop_id"], {
            name: "idx_partner_settlements_crop_id",
        });
        await queryInterface.addIndex("partner_settlements", ["from_contact_id", "to_contact_id"], {
            name: "idx_partner_settlements_contacts",
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("partner_settlements");
    },
};
