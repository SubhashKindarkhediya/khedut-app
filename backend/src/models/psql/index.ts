import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";
import { type Model, type ModelStatic, Sequelize } from "sequelize";
import { ENV_VARIABLE } from "../../configs/env";
import { logger } from "../../configs/logger";
import type { IAssociableModel } from "../../types/sequelize-extensions";

export interface IPsqlDatabase {
    sequelize: Sequelize;
    Sequelize: typeof Sequelize;
    models: Record<string, ModelStatic<Model>>;
    [modelName: string]: unknown;
}

export const sequelize = new Sequelize(ENV_VARIABLE.PG_DB_NAME, ENV_VARIABLE.PG_USER, ENV_VARIABLE.PG_PASSWORD, {
    host: ENV_VARIABLE.PG_HOST,
    port: ENV_VARIABLE.PG_PORT,
    dialect: ENV_VARIABLE.PG_DIALECT,
    logging: ENV_VARIABLE.PG_LOGGING ? (msg: string) => logger.debug(msg) : false,
    pool: {
        max: ENV_VARIABLE.PG_POOL_MAX,
        min: ENV_VARIABLE.PG_POOL_MIN,
        acquire: ENV_VARIABLE.PG_POOL_ACQUIRE,
        idle: ENV_VARIABLE.PG_POOL_IDLE,
    },
    define: {
        timestamps: true,
        paranoid: true,
        underscored: true,
    },
});

const models: Record<string, ModelStatic<Model>> = {};

const loadModels = (): void => {
    const currentFile = path.basename(__filename);
    const files = fs.readdirSync(__dirname);

    for (const file of files) {
        if (file === currentFile || file.startsWith(".") || file.endsWith(".d.ts") || file.endsWith(".map") || (!file.endsWith(".ts") && !file.endsWith(".js"))) {
            continue;
        }

        const fullPath = path.join(__dirname, file);
        const stat = fs.statSync(fullPath);
        if (stat.isDirectory()) {
            continue;
        }

        const imported = require(fullPath) as Record<string, unknown>;
        const candidate = (imported.default ?? Object.values(imported)[0]) as unknown;

        if (typeof candidate === "function") {
            const maybeModel = candidate as IAssociableModel;
            if (typeof maybeModel.init === "function" && maybeModel.name) {
                models[maybeModel.name] = maybeModel;
            } else {
                const initialized = (candidate as (seq: Sequelize) => ModelStatic<Model>)(sequelize);
                if (initialized?.name) {
                    models[initialized.name] = initialized;
                }
            }
        }
    }

    for (const model of Object.values(models)) {
        const associable = model as IAssociableModel;
        if (typeof associable.associate === "function") {
            associable.associate(models);
        }
        if (typeof associable.addHooks === "function") {
            associable.addHooks(models);
        }
    }
};

loadModels();

export const ensurePostgresDatabaseExists = async (): Promise<void> => {
    const client = new Client({
        host: ENV_VARIABLE.PG_HOST,
        port: ENV_VARIABLE.PG_PORT,
        user: ENV_VARIABLE.PG_USER,
        password: ENV_VARIABLE.PG_PASSWORD,
        database: "postgres",
    });

    try {
        await client.connect();
        const dbName = ENV_VARIABLE.PG_DB_NAME;
        const result = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [dbName]);

        if (result.rowCount === 0) {
            const escapedName = dbName.replace(/"/g, '""');
            await client.query(`CREATE DATABASE "${escapedName}"`);
            logger.info(`PostgreSQL database "${dbName}" created automatically`);
        }
    } finally {
        await client.end();
    }
};

export const connectPostgresDb = async (): Promise<Sequelize> => {
    await ensurePostgresDatabaseExists();
    await sequelize.authenticate();
    logger.info(`PostgreSQL connected successfully to ${ENV_VARIABLE.PG_HOST}:${ENV_VARIABLE.PG_PORT}/${ENV_VARIABLE.PG_DB_NAME}`);
    return sequelize;
};

export const db: IPsqlDatabase = {
    sequelize,
    Sequelize,
    models,
    ...models,
};
