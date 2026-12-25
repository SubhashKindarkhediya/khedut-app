/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn("labour_entries", "half_day_worker_count", {
            type: Sequelize.INTEGER,
            allowNull: false,
            defaultValue: 0,
        });

        await queryInterface.addColumn("labour_entries", "half_day_count", {
            type: Sequelize.DECIMAL(8, 2),
            allowNull: true,
            defaultValue: 0,
        });
    },

    async down(queryInterface) {
        await queryInterface.removeColumn("labour_entries", "half_day_count");
        await queryInterface.removeColumn("labour_entries", "half_day_worker_count");
    },
};
