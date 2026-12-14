/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("farms", {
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
            name: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            land_type: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            area_value: {
                type: Sequelize.DECIMAL(12, 3),
                allowNull: true,
            },
            area_unit: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            pincode: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            state: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            district: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            taluka: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            village: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            survey_no: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            khata_no: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            notes: {
                type: Sequelize.TEXT,
                allowNull: true,
            },
            status: {
                type: Sequelize.STRING,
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

        await queryInterface.addIndex("farms", ["user_id"], {
            name: "idx_farms_user_id",
        });
        await queryInterface.addIndex("farms", ["user_id", "land_type"], {
            name: "idx_farms_user_land_type",
        });
        await queryInterface.addIndex("farms", ["user_id", "status"], {
            name: "idx_farms_user_status",
        });
        await queryInterface.addIndex("farms", ["pincode"], {
            name: "idx_farms_pincode",
        });
        await queryInterface.addIndex("farms", ["user_id", "name"], {
            name: "idx_farms_user_name_unique",
            unique: true,
            where: {
                deleted_at: null,
            },
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("farms");
    },
};
