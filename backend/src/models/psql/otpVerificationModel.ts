import { DataTypes, Model, type Sequelize } from "sequelize";
import { OTP_PURPOSE } from "../../constants/app";
import type { IOtpVerificationAttributes } from "../../interfaces";
import type { TOtpVerificationCreationAttributes } from "../../types";

export class OtpVerification extends Model<IOtpVerificationAttributes, TOtpVerificationCreationAttributes> implements IOtpVerificationAttributes {
    declare id: string;
    declare countryCode: string;
    declare phone: string;
    declare otpCode: string;
    declare purpose: OTP_PURPOSE;
    declare expiresAt: Date;
    declare attempts: number;
    declare isVerified: boolean;
    declare verifiedAt: Date | null;
    declare createdBy: string | null;
    declare updatedBy: string | null;
    declare deletedBy: string | null;
    declare readonly createdAt: Date;
    declare readonly updatedAt: Date;
    declare readonly deletedAt: Date | null;

    public static associate(_db: Record<string, unknown>): void {
        // Define associations if required
    }

    public static addHooks(_db: Record<string, unknown>): void {
        // Define lifecycle hooks here
    }
}

export const initOtpVerificationModel = (sequelize: Sequelize): typeof OtpVerification => {
    OtpVerification.init(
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
            },
            otpCode: {
                type: DataTypes.STRING,
                allowNull: true,
                field: "otp_code",
            },
            purpose: {
                type: DataTypes.STRING,
                allowNull: true,
                defaultValue: OTP_PURPOSE.LOGIN,
            },
            expiresAt: {
                type: DataTypes.DATE,
                allowNull: true,
                field: "expires_at",
            },
            attempts: {
                type: DataTypes.INTEGER,
                allowNull: true,
                defaultValue: 0,
            },
            isVerified: {
                type: DataTypes.BOOLEAN,
                allowNull: true,
                defaultValue: false,
                field: "is_verified",
            },
            verifiedAt: {
                type: DataTypes.DATE,
                allowNull: true,
                field: "verified_at",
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
            modelName: "OtpVerification",
            tableName: "otp_verifications",
            timestamps: true,
            paranoid: true,
            underscored: true,
        },
    );

    return OtpVerification;
};

export default initOtpVerificationModel;
