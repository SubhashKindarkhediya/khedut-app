import { CronJob } from "cron";
import { logger } from "../configs/logger";
import { CRON_SCHEDULES, CRON_TIMEZONE } from "../constants/cronJob";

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
