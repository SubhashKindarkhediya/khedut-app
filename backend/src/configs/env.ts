import path from "node:path";
import dotenv from "dotenv";
import Joi from "joi";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });

interface IEnvConfig {
    NODE_ENV: "development" | "staging" | "production" | "test";
    PORT: number;
    APP_NAME: string;
    API_PREFIX: string;
    JWT_SECRET: string;
    JWT_EXPIRES_IN: string;
    JWT_REFRESH_SECRET: string;
    JWT_REFRESH_EXPIRES_IN: string;
    BCRYPT_SALT_ROUNDS: number;
    RATE_LIMIT_WINDOW_MS: number;
    RATE_LIMIT_MAX_REQUESTS: number;
    CORS_ORIGIN: string;
    MONGO_URI: string;
    PG_HOST: string;
    PG_PORT: number;
    PG_USER: string;
    PG_PASSWORD: string;
    PG_DB_NAME: string;
    PG_DIALECT: "postgres";
    PG_LOGGING: boolean;
    PG_POOL_MAX: number;
    PG_POOL_MIN: number;
    PG_POOL_ACQUIRE: number;
    PG_POOL_IDLE: number;
    LOG_LEVEL: string;
    LOG_DIR: string;
    MAX_FILE_SIZE_MB: number;
    UPLOAD_DIR: string;
    OTP_MOCK_MODE: boolean;
    DEFAULT_OTP: string;
    OTP_EXPIRY_MINUTES: number;
    OTP_MAX_ATTEMPTS: number;
    REDIS_ENABLED: boolean;
    REDIS_HOST: string;
    REDIS_PORT: number;
    REDIS_PASSWORD: string;
    REDIS_DB: number;
    REDIS_TTL_SECONDS: number;
    DATA_GOV_IN_API_KEY: string;
    DATA_GOV_IN_BASE_URL: string;
    DATA_GOV_IN_DAILY_RESOURCE_ID: string;
    DATA_GOV_IN_VARIETY_RESOURCE_ID: string;
    MANDI_SYNC_ENABLED: boolean;
    MANDI_SYNC_TIMEZONE: string;
    MANDI_SYNC_CRON: string;
    MANDI_SYNC_TIMEOUT_MS: number;
    MANDI_SYNC_MAX_RETRIES: number;
}

const envSchema = Joi.object<IEnvConfig>({
    NODE_ENV: Joi.string().valid("development", "staging", "production", "test").default("development"),
    PORT: Joi.number().port().default(5000),
    APP_NAME: Joi.string().default("Khedut API"),
    API_PREFIX: Joi.string().default("/api/v1"),
    JWT_SECRET: Joi.string().min(8).default("dev_jwt_secret_change_me_in_production"),
    JWT_EXPIRES_IN: Joi.string().default("1d"),
    JWT_REFRESH_SECRET: Joi.string().min(8).default("dev_jwt_refresh_secret_change_me_in_production"),
    JWT_REFRESH_EXPIRES_IN: Joi.string().default("30d"),
    BCRYPT_SALT_ROUNDS: Joi.number().integer().min(4).max(16).default(10),
    RATE_LIMIT_WINDOW_MS: Joi.number().integer().positive().default(900000),
    RATE_LIMIT_MAX_REQUESTS: Joi.number().integer().positive().default(100),
    CORS_ORIGIN: Joi.string().default("*"),
    MONGO_URI: Joi.string()
        .uri({ scheme: ["mongodb", "mongodb+srv"] })
        .default("mongodb://127.0.0.1:27017/khedut_db"),
    PG_HOST: Joi.string().default("127.0.0.1"),
    PG_PORT: Joi.number().port().default(5432),
    PG_USER: Joi.string().default("postgres"),
    PG_PASSWORD: Joi.string().allow("").default("postgres"),
    PG_DB_NAME: Joi.string().default("khedut_db"),
    PG_DIALECT: Joi.string().valid("postgres").default("postgres"),
    PG_LOGGING: Joi.boolean().default(false),
    PG_POOL_MAX: Joi.number().integer().positive().default(10),
    PG_POOL_MIN: Joi.number().integer().min(0).default(0),
    PG_POOL_ACQUIRE: Joi.number().integer().positive().default(30000),
    PG_POOL_IDLE: Joi.number().integer().positive().default(10000),
    LOG_LEVEL: Joi.string().valid("error", "warn", "info", "http", "verbose", "debug", "silly").default("debug"),
    LOG_DIR: Joi.string().default("logs"),
    MAX_FILE_SIZE_MB: Joi.number().positive().default(10),
    UPLOAD_DIR: Joi.string().default("public/uploads"),
    OTP_MOCK_MODE: Joi.boolean().default(true),
    DEFAULT_OTP: Joi.string().default("555555"),
    OTP_EXPIRY_MINUTES: Joi.number().integer().positive().default(5),
    OTP_MAX_ATTEMPTS: Joi.number().integer().positive().default(5),
    REDIS_ENABLED: Joi.boolean().default(true),
    REDIS_HOST: Joi.string().default("127.0.0.1"),
    REDIS_PORT: Joi.number().port().default(6379),
    REDIS_PASSWORD: Joi.string().allow("").default(""),
    REDIS_DB: Joi.number().integer().min(0).default(0),
    REDIS_TTL_SECONDS: Joi.number().integer().positive().default(1800),
    DATA_GOV_IN_API_KEY: Joi.string().allow("").default(""),
    DATA_GOV_IN_BASE_URL: Joi.string().uri().default("https://api.data.gov.in/resource"),
    DATA_GOV_IN_DAILY_RESOURCE_ID: Joi.string().default("9ef84268-d588-465a-a308-a864a43d0070"),
    DATA_GOV_IN_VARIETY_RESOURCE_ID: Joi.string().default("35985678-0d79-46b4-9ed6-6f13308a1d24"),
    MANDI_SYNC_ENABLED: Joi.boolean().default(true),
    MANDI_SYNC_TIMEZONE: Joi.string().default("Asia/Kolkata"),
    MANDI_SYNC_CRON: Joi.string().default("30 12,16,20 * * *"),
    MANDI_SYNC_TIMEOUT_MS: Joi.number().integer().positive().default(15000),
    MANDI_SYNC_MAX_RETRIES: Joi.number().integer().min(0).max(5).default(3),
}).unknown(true);

const { error, value } = envSchema.validate(process.env, {
    abortEarly: false,
    convert: true,
});

if (error) {
    throw new Error(`Environment validation error: ${error.details.map((detail) => detail.message).join("; ")}`);
}

export const ENV_VARIABLE: IEnvConfig = value;
