/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("equipment_rentals", {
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
            attached_equipment_id: {
                type: Sequelize.UUID,
                allowNull: true,
                references: {
                    model: "equipments",
                    key: "id",
                },
                onUpdate: "CASCADE",
                onDelete: "SET NULL",
            },
            party_contact_id: {
                type: Sequelize.UUID,
                allowNull: true,
                references: {
                    model: "contacts",
                    key: "id",
                },
                onUpdate: "CASCADE",
                onDelete: "SET NULL",
            },
            driver_contact_id: {
                type: Sequelize.UUID,
                allowNull: true,
                references: {
                    model: "contacts",
                    key: "id",
                },
                onUpdate: "CASCADE",
                onDelete: "SET NULL",
            },
            rental_date: {
                type: Sequelize.DATEONLY,
                allowNull: true,
            },
            work_title: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            village: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            billing_unit: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            duration_minutes: {
                type: Sequelize.INTEGER,
                allowNull: true,
            },
            qty: {
                type: Sequelize.DECIMAL(14, 3),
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
            driver_fee_type: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            driver_fee_rate: {
                type: Sequelize.DECIMAL(14, 2),
                allowNull: true,
            },
            driver_fee_amount: {
                type: Sequelize.DECIMAL(14, 2),
                allowNull: true,
                defaultValue: 0,
            },
            partner_share_overrides: {
                type: Sequelize.JSONB,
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

        await queryInterface.addIndex("equipment_rentals", ["user_id"], {
            name: "idx_eq_rentals_user_id",
        });
        await queryInterface.addIndex("equipment_rentals", ["user_id", "equipment_id"], {
            name: "idx_eq_rentals_user_equipment",
        });
        await queryInterface.addIndex("equipment_rentals", ["user_id", "party_contact_id"], {
            name: "idx_eq_rentals_user_party",
        });
        await queryInterface.addIndex("equipment_rentals", ["user_id", "driver_contact_id"], {
            name: "idx_eq_rentals_user_driver",
        });
        await queryInterface.addIndex("equipment_rentals", ["user_id", "rental_date"], {
            name: "idx_eq_rentals_user_date",
        });
        await queryInterface.addIndex("equipment_rentals", ["user_id", "payment_status"], {
            name: "idx_eq_rentals_user_pay_status",
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("equipment_rentals");
    },
};
