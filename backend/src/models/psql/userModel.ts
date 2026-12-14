import { DataTypes, Model, type ModelStatic, type Sequelize } from "sequelize";
import { APP_LANGUAGE, COMMON_STATUS, USER_TYPE } from "../../constants/app";
import type { IUserAttributes } from "../../interfaces";
import type { TUserCreationAttributes } from "../../types";

export class User extends Model<IUserAttributes, TUserCreationAttributes> implements IUserAttributes {
    declare id: string;
    declare countryCode: string;
    declare phone: string;
    declare name: string | null;
    declare language: APP_LANGUAGE;
    declare userType: USER_TYPE;
    declare village: string | null;
    declare taluka: string | null;
    declare district: string | null;
    declare state: string | null;
    declare pincode: string | null;
    declare profileImage: string | null;
    declare isProfileComplete: boolean;
    declare status: COMMON_STATUS;
    declare lastLoginAt: Date | null;
    declare createdBy: string | null;
    declare updatedBy: string | null;
    declare deletedBy: string | null;
    declare readonly createdAt: Date;
    declare readonly updatedAt: Date;
    declare readonly deletedAt: Date | null;

    public static associate(db: Record<string, ModelStatic<Model>>): void {
        if (db.FarmYear) {
            User.hasMany(db.FarmYear, { foreignKey: "userId", as: "farmYears" });
        }
    }

    public static addHooks(_db: Record<string, unknown>): void {
        // Define User lifecycle hooks here
    }
}

export const initUserModel = (sequelize: Sequelize): typeof User => {
    User.init(
        {
            id: {
                type: DataTypes.UUID,
                defaultValue: DataTypes.UUIDV4,
                primaryKey: true,
                allowNull: false,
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
                unique: true,
            },
            name: {
                type: DataTypes.STRING,
                allowNull: true,
            },
            language: {
                type: DataTypes.STRING,
                allowNull: true,
                defaultValue: APP_LANGUAGE.GU,
            },
            userType: {
                type: DataTypes.STRING,
                allowNull: true,
                defaultValue: USER_TYPE.FARMER,
                field: "user_type",
            },
            village: {
                type: DataTypes.STRING,
                allowNull: true,
            },
            taluka: {
                type: DataTypes.STRING,
                allowNull: true,
            },
            district: {
                type: DataTypes.STRING,
                allowNull: true,
            },
            state: {
                type: DataTypes.STRING,
                allowNull: true,
            },
            pincode: {
                type: DataTypes.STRING,
                allowNull: true,
            },
            profileImage: {
                type: DataTypes.STRING,
                allowNull: true,
                field: "profile_image",
            },
            isProfileComplete: {
                type: DataTypes.BOOLEAN,
                allowNull: true,
                defaultValue: false,
                field: "is_profile_complete",
            },
            status: {
                type: DataTypes.STRING,
                allowNull: true,
                defaultValue: COMMON_STATUS.ACTIVE,
            },
            lastLoginAt: {
                type: DataTypes.DATE,
                allowNull: true,
                field: "last_login_at",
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
            modelName: "User",
            tableName: "users",
            timestamps: true,
            paranoid: true,
            underscored: true,
        },
    );

    return User;
};

export default initUserModel;
