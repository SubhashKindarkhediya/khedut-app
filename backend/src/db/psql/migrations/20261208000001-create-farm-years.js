/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("farm_years", {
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
            label: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            start_date: {
                type: Sequelize.DATEONLY,
                allowNull: true,
            },
            end_date: {
                type: Sequelize.DATEONLY,
                allowNull: true,
            },
            is_current: {
                type: Sequelize.BOOLEAN,
                allowNull: true,
                defaultValue: true,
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

        await queryInterface.addIndex("farm_years", ["user_id", "label"], {
            name: "idx_farm_years_user_label_unique",
            unique: true,
            where: {
                deleted_at: null,
            },
        });
        await queryInterface.addIndex("farm_years", ["user_id", "is_current"], {
            name: "idx_farm_years_user_is_current",
        });
        await queryInterface.addIndex("farm_years", ["user_id", "status"], {
            name: "idx_farm_years_user_status",
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("farm_years");
    },
};
