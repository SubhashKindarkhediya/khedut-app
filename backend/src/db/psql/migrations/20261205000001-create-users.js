/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("users", {
            id: {
                type: Sequelize.UUID,
                defaultValue: Sequelize.UUIDV4,
                primaryKey: true,
                allowNull: false,
            },
            country_code: {
                type: Sequelize.STRING,
                allowNull: true,
                defaultValue: "+91",
            },
            phone: {
                type: Sequelize.STRING,
                allowNull: true,
                unique: true,
            },
            name: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            language: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            village: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            taluka: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            district: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            profile_image: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            is_profile_complete: {
                type: Sequelize.BOOLEAN,
                allowNull: true,
                defaultValue: false,
            },
            status: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            last_login_at: {
                type: Sequelize.DATE,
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

        await queryInterface.addIndex("users", ["phone"], {
            name: "idx_users_phone_unique",
            unique: true,
        });
        await queryInterface.addIndex("users", ["status"], {
            name: "idx_users_status",
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("users");
    },
};
