/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn("users", "state", {
            type: Sequelize.STRING,
            allowNull: true,
        });
        await queryInterface.addColumn("users", "pincode", {
            type: Sequelize.STRING,
            allowNull: true,
        });
        await queryInterface.addIndex("users", ["pincode"], {
            name: "idx_users_pincode",
        });
    },

    async down(queryInterface) {
        await queryInterface.removeIndex("users", "idx_users_pincode");
        await queryInterface.removeColumn("users", "pincode");
        await queryInterface.removeColumn("users", "state");
    },
};
