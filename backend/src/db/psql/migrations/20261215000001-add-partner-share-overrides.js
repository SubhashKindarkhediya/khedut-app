/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn("expenses", "partner_share_overrides", {
            type: Sequelize.JSONB,
            allowNull: true,
            defaultValue: null,
        });

        await queryInterface.addColumn("labour_entries", "partner_share_overrides", {
            type: Sequelize.JSONB,
            allowNull: true,
            defaultValue: null,
        });
    },

    async down(queryInterface) {
        await queryInterface.removeColumn("labour_entries", "partner_share_overrides");
        await queryInterface.removeColumn("expenses", "partner_share_overrides");
    },
};
