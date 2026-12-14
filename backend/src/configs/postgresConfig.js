const path = require("node:path");
require("dotenv").config({ path: path.resolve(process.cwd(), ".env") });

const baseConfig = {
    username: process.env.PG_USER || "postgres",
    password: process.env.PG_PASSWORD || "postgres",
    database: process.env.PG_DB_NAME || "khedut_db",
    host: process.env.PG_HOST || "127.0.0.1",
    port: Number(process.env.PG_PORT || 5432),
    dialect: process.env.PG_DIALECT || "postgres",
    logging: process.env.PG_LOGGING === "true" ? console.log : false,
    pool: {
        max: Number(process.env.PG_POOL_MAX || 10),
        min: Number(process.env.PG_POOL_MIN || 0),
        acquire: Number(process.env.PG_POOL_ACQUIRE || 30000),
        idle: Number(process.env.PG_POOL_IDLE || 10000),
    },
};

module.exports = {
    development: baseConfig,
    staging: baseConfig,
    production: baseConfig,
    test: baseConfig,
};
