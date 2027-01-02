import { CronJob } from "cron";
import { container } from "tsyringe";
import { ENV_VARIABLE } from "../configs/env";
import { logger } from "../configs/logger";
import { MANDI_SYNC_TRIGGER } from "../constants/app";
import { CRON_SCHEDULES, CRON_TIMEZONE } from "../constants/cronJob";
import { MandiSyncService } from "../services/Concrete/mandiSyncService";

const registeredJobs: CronJob[] = [];

export const startCronJobs = (): void => {
    const heartbeatJob = new CronJob(
        CRON_SCHEDULES.EVERY_HOUR,
        () => {
            logger.debug("Cron heartbeat job executed");
        },
        null,
        false,
        CRON_TIMEZONE,
    );

    registeredJobs.push(heartbeatJob);

    if (ENV_VARIABLE.MANDI_SYNC_ENABLED) {
        const mandiSyncJob = new CronJob(
            ENV_VARIABLE.MANDI_SYNC_CRON || CRON_SCHEDULES.MANDI_SYNC_DEFAULT,
            () => {
                void (async () => {
                    try {
                        const syncService = container.resolve(MandiSyncService);
                        if (syncService.isSyncInProgress()) {
                            logger.warn("Scheduled mandi sync skipped because previous sync is still running");
                            return;
                        }
                        await syncService.syncGujaratPrices(MANDI_SYNC_TRIGGER.CRON);
                    } catch (error) {
                        logger.error("Scheduled mandi sync job failed", {
                            error: error instanceof Error ? error.message : String(error),
                        });
                    }
                })();
            },
            null,
            false,
            ENV_VARIABLE.MANDI_SYNC_TIMEZONE || CRON_TIMEZONE,
        );

        registeredJobs.push(mandiSyncJob);
        logger.info(`Registered mandi sync cron job (${ENV_VARIABLE.MANDI_SYNC_CRON} ${ENV_VARIABLE.MANDI_SYNC_TIMEZONE})`);
    }

    for (const job of registeredJobs) {
        job.start();
    }

    logger.info(`Started ${registeredJobs.length} cron job(s)`);
};

export const stopCronJobs = (): void => {
    for (const job of registeredJobs) {
        job.stop();
    }
};
