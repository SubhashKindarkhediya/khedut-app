/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn("crops", "seasons", {
            type: Sequelize.JSONB,
            allowNull: false,
            defaultValue: [],
        });

        await queryInterface.addColumn("crops", "is_intercrop", {
            type: Sequelize.BOOLEAN,
            allowNull: false,
            defaultValue: false,
        });

        await queryInterface.addColumn("crops", "parent_crop_id", {
            type: Sequelize.UUID,
            allowNull: true,
            defaultValue: null,
            references: {
                model: "crops",
                key: "id",
            },
            onUpdate: "CASCADE",
            onDelete: "SET NULL",
        });

        // Backfill existing crops' seasons array from their season_type column
        await queryInterface.sequelize.query(`
            UPDATE crops
            SET seasons = jsonb_build_array(season_type)
            WHERE season_type IS NOT NULL AND (seasons IS NULL OR jsonb_array_length(seasons) = 0);
        `);
    },

    async down(queryInterface) {
        await queryInterface.removeColumn("crops", "parent_crop_id");
        await queryInterface.removeColumn("crops", "is_intercrop");
        await queryInterface.removeColumn("crops", "seasons");
    },
};
