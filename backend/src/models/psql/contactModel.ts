import { DataTypes, Model, type ModelStatic, type Sequelize } from "sequelize";
import { COMMON_STATUS, CONTACT_TYPE } from "../../constants/app";
import type { IContactAttributes } from "../../interfaces";
import type { TContactCreationAttributes } from "../../types";

export class Contact extends Model<IContactAttributes, TContactCreationAttributes> implements IContactAttributes {
    declare id: string;
    declare userId: string;
    declare name: string;
    declare countryCode: string | null;
    declare phone: string | null;
    declare contactType: CONTACT_TYPE;
    declare village: string | null;
    declare notes: string | null;
    declare isSelf: boolean;
    declare linkedUserId: string | null;
    declare status: COMMON_STATUS;
    declare createdBy: string | null;
    declare updatedBy: string | null;
    declare deletedBy: string | null;
    declare readonly createdAt: Date;
    declare readonly updatedAt: Date;
    declare readonly deletedAt: Date | null;

    public static associate(db: Record<string, ModelStatic<Model>>): void {
        if (db.User) {
            Contact.belongsTo(db.User, { foreignKey: "userId", as: "user" });
            Contact.belongsTo(db.User, { foreignKey: "linkedUserId", as: "linkedUser" });
        }
    }

    public static addHooks(_db: Record<string, ModelStatic<Model>>): void {
        // Define Contact lifecycle hooks here
    }
}

export const initContactModel = (sequelize: Sequelize): typeof Contact => {
    Contact.init(
        {
            id: {
                type: DataTypes.UUID,
                defaultValue: DataTypes.UUIDV4,
                primaryKey: true,
                allowNull: false,
            },
            userId: {
                type: DataTypes.UUID,
                allowNull: true,
                field: "user_id",
            },
            name: {
                type: DataTypes.STRING,
                allowNull: true,
            },
            countryCode: {
                type: DataTypes.STRING,
                allowNull: true,
                defaultValue: "+91",
                field: "country_code",
            },
            phone: {
                type: DataTypes.STRING,
                allowNull: true,
            },
            contactType: {
                type: DataTypes.STRING,
                allowNull: true,
                defaultValue: CONTACT_TYPE.OTHER,
                field: "contact_type",
            },
            village: {
                type: DataTypes.STRING,
                allowNull: true,
            },
            notes: {
                type: DataTypes.TEXT,
                allowNull: true,
            },
            isSelf: {
                type: DataTypes.BOOLEAN,
                allowNull: true,
                defaultValue: false,
                field: "is_self",
            },
            linkedUserId: {
                type: DataTypes.UUID,
                allowNull: true,
                field: "linked_user_id",
            },
            status: {
                type: DataTypes.STRING,
                allowNull: true,
                defaultValue: COMMON_STATUS.ACTIVE,
            },
            createdBy: {
                type: DataTypes.STRING,
                allowNull: true,
                field: "created_by",
            },
            updatedBy: {
                type: DataTypes.STRING,
                allowNull: true,
                field: "updated_by",
            },
            deletedBy: {
                type: DataTypes.STRING,
                allowNull: true,
                field: "deleted_by",
            },
        },
        {
            sequelize,
            modelName: "Contact",
            tableName: "contacts",
            timestamps: true,
            paranoid: true,
            underscored: true,
        },
    );

    return Contact;
};

export default initContactModel;
