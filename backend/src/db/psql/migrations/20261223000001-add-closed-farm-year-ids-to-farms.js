/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn("farms", "closed_farm_year_ids", {
            type: Sequelize.JSONB,
            allowNull: false,
            defaultValue: [],
        });
    },

    async down(queryInterface) {
        await queryInterface.removeColumn("farms", "closed_farm_year_ids");
    },
};
