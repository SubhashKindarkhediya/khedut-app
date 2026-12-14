/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("contacts", {
            id: {
                type: Sequelize.UUID,
                defaultValue: Sequelize.UUIDV4,
                primaryKey: true,
                allowNull: false,
            },
            user_id: {
                type: Sequelize.UUID,
                allowNull: true,
                references: {
                    model: "users",
                    key: "id",
                },
                onUpdate: "CASCADE",
                onDelete: "SET NULL",
            },
            name: {
                type: Sequelize.STRING,
                allowNull: true,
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
            contact_type: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            village: {
                type: Sequelize.STRING,
                allowNull: true,
            },
            notes: {
                type: Sequelize.TEXT,
                allowNull: true,
            },
            is_self: {
                type: Sequelize.BOOLEAN,
                allowNull: true,
                defaultValue: false,
            },
            linked_user_id: {
                type: Sequelize.UUID,
                allowNull: true,
                references: {
                    model: "users",
                    key: "id",
                },
                onUpdate: "CASCADE",
                onDelete: "SET NULL",
            },
            status: {
                type: Sequelize.STRING,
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

        await queryInterface.addIndex("contacts", ["user_id"], {
            name: "idx_contacts_user_id",
        });
        await queryInterface.addIndex("contacts", ["user_id", "contact_type"], {
            name: "idx_contacts_user_contact_type",
        });
        await queryInterface.addIndex("contacts", ["user_id", "status"], {
            name: "idx_contacts_user_status",
        });
        await queryInterface.addIndex("contacts", ["user_id", "phone"], {
            name: "idx_contacts_user_phone_unique",
            unique: true,
            where: {
                phone: {
                    [Sequelize.Op.ne]: null,
                },
                deleted_at: null,
            },
        });
        await queryInterface.addIndex("contacts", ["user_id"], {
            name: "idx_contacts_user_self_unique",
            unique: true,
            where: {
                is_self: true,
                deleted_at: null,
            },
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("contacts");
    },
};
