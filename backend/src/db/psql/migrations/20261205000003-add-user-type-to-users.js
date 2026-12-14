/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn("users", "user_type", {
            type: Sequelize.STRING,
            allowNull: true,
        });

        await queryInterface.addIndex("users", ["user_type"], {
            name: "idx_users_user_type",
        });
    },

    async down(queryInterface) {
        await queryInterface.removeIndex("users", "idx_users_user_type");
        await queryInterface.removeColumn("users", "user_type");
    },
};
