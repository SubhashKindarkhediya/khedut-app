/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface) {
        const expDesc = await queryInterface.describeTable("equipment_expenses");
        if (expDesc.meter_reading) {
            await queryInterface.removeColumn("equipment_expenses", "meter_reading");
        }

        const rentDesc = await queryInterface.describeTable("equipment_rentals");
        if (rentDesc.attachment_urls) {
            await queryInterface.removeColumn("equipment_rentals", "attachment_urls");
        }
    },

    async down(queryInterface, Sequelize) {
        const expDesc = await queryInterface.describeTable("equipment_expenses");
        if (!expDesc.meter_reading) {
            await queryInterface.addColumn("equipment_expenses", "meter_reading", {
                type: Sequelize.DECIMAL(12, 2),
                allowNull: true,
            });
        }

        const rentDesc = await queryInterface.describeTable("equipment_rentals");
        if (!rentDesc.attachment_urls) {
            await queryInterface.addColumn("equipment_rentals", "attachment_urls", {
                type: Sequelize.JSONB,
                allowNull: false,
                defaultValue: [],
            });
        }
    },
};
