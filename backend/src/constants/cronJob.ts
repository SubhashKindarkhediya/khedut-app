export const CRON_SCHEDULES = {
    EVERY_MINUTE: "* * * * *",
    EVERY_FIVE_MINUTES: "*/5 * * * *",
    EVERY_HOUR: "0 * * * *",
    EVERY_DAY_MIDNIGHT: "0 0 * * *",
    MANDI_SYNC_DEFAULT: "30 12,16,20 * * *",
} as const;

export const CRON_TIMEZONE = "Asia/Kolkata";
