/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("otp_verifications", {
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
            },
            otp_code: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            purpose: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            expires_at: {
                type: Sequelize.DATE,
                allowNull: true,
            },
            attempts: {
                type: Sequelize.INTEGER,
                allowNull: true,
                defaultValue: 0,
            },
            is_verified: {
                type: Sequelize.BOOLEAN,
                allowNull: true,
                defaultValue: false,
            },
            verified_at: {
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

        await queryInterface.addIndex("otp_verifications", ["phone", "purpose", "is_verified"], {
            name: "idx_otp_verifications_phone_purpose_verified",
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("otp_verifications");
    },
};
