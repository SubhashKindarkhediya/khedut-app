/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn("expenses", "attachment_urls", {
            type: Sequelize.JSONB,
            allowNull: false,
            defaultValue: [],
        });

        await queryInterface.addColumn("incomes", "attachment_urls", {
            type: Sequelize.JSONB,
            allowNull: false,
            defaultValue: [],
        });

        await queryInterface.sequelize.query(`
            UPDATE expenses
            SET attachment_urls = jsonb_build_array(attachment_url)
            WHERE attachment_url IS NOT NULL AND attachment_url <> '' AND (attachment_urls IS NULL OR jsonb_array_length(attachment_urls) = 0);
        `);

        await queryInterface.sequelize.query(`
            UPDATE incomes
            SET attachment_urls = jsonb_build_array(attachment_url)
            WHERE attachment_url IS NOT NULL AND attachment_url <> '' AND (attachment_urls IS NULL OR jsonb_array_length(attachment_urls) = 0);
        `);
    },

    async down(queryInterface) {
        await queryInterface.removeColumn("incomes", "attachment_urls");
        await queryInterface.removeColumn("expenses", "attachment_urls");
    },
};
