/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("equipments", {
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
            category: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            brand_model: {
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

        await queryInterface.addIndex("equipments", ["user_id"], {
            name: "idx_equipments_user_id",
        });
        await queryInterface.addIndex("equipments", ["user_id", "category"], {
            name: "idx_equipments_user_category",
        });
        await queryInterface.addIndex("equipments", ["user_id", "status"], {
            name: "idx_equipments_user_status",
        });
        await queryInterface.addIndex("equipments", ["user_id", "name"], {
            name: "idx_equipments_user_name_unique",
            unique: true,
            where: {
                deleted_at: null,
            },
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("equipments");
    },
};
