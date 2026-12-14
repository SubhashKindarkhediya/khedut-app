import "reflect-metadata";
import { logger } from "../configs/logger";

const runScript = async (): Promise<void> => {
    const scriptName = process.argv[2] || "default";
    logger.info(`Executing standalone script: ${scriptName}`);
    // Register and invoke one-off maintenance/migration scripts here
    logger.info(`Completed standalone script: ${scriptName}`);
};

runScript()
    .then(() => {
        process.exit(0);
    })
    .catch((error: unknown) => {
        logger.error("Script execution failed", error);
        process.exit(1);
    });
