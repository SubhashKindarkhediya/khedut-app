/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("crops", {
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
            season_type: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            crop_code: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            crop_name: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            variety: {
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
            sowing_date: {
                type: Sequelize.DATEONLY,
                allowNull: true,
            },
            harvest_date: {
                type: Sequelize.DATEONLY,
                allowNull: true,
            },
            status: {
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

        await queryInterface.addIndex("crops", ["user_id"], {
            name: "idx_crops_user_id",
        });
        await queryInterface.addIndex("crops", ["user_id", "farm_year_id", "season_type"], {
            name: "idx_crops_user_year_season",
        });
        await queryInterface.addIndex("crops", ["farm_id"], {
            name: "idx_crops_farm_id",
        });
        await queryInterface.addIndex("crops", ["crop_code"], {
            name: "idx_crops_crop_code",
        });
        await queryInterface.addIndex("crops", ["status"], {
            name: "idx_crops_status",
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("crops");
    },
};
