import "reflect-metadata";
import "./models/mongodb";
import "./models/psql";
import "./containers/container";
import { ENV_VARIABLE } from "./configs/env";
import { logger } from "./configs/logger";
import { startCronJobs, stopCronJobs } from "./cronJobs";
import { connectMongoDb } from "./models/mongodb";
import { connectPostgresDb } from "./models/psql";
import { createApp } from "./server";

const bootstrap = async (): Promise<void> => {
    try {
        await connectPostgresDb();
        await connectMongoDb();

        const app = createApp();
        const server = app.listen(ENV_VARIABLE.PORT, () => {
            logger.info(`${ENV_VARIABLE.APP_NAME} is listening on port ${ENV_VARIABLE.PORT} (${ENV_VARIABLE.NODE_ENV})`);
        });

        startCronJobs();

        const shutdown = (signal: string): void => {
            logger.info(`Received ${signal}, shutting down gracefully...`);
            stopCronJobs();
            server.close(() => {
                logger.info("HTTP server closed");
                process.exit(0);
            });
        };

        process.on("SIGINT", () => shutdown("SIGINT"));
        process.on("SIGTERM", () => shutdown("SIGTERM"));
    } catch (error) {
        logger.error("Failed to bootstrap application", error);
        process.exit(1);
    }
};

void bootstrap();
