export const CRON_SCHEDULES = {
    EVERY_MINUTE: "* * * * *",
    EVERY_FIVE_MINUTES: "*/5 * * * *",
    EVERY_HOUR: "0 * * * *",
    EVERY_DAY_MIDNIGHT: "0 0 * * *",
} as const;

export const CRON_TIMEZONE = "Asia/Kolkata";
