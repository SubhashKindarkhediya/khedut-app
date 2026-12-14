import fs from "node:fs";
import path from "node:path";
import chalk from "chalk";
import winston from "winston";
import DailyRotateFile from "winston-daily-rotate-file";
import { ENV_VARIABLE } from "./env";

const logDirectory = path.resolve(process.cwd(), ENV_VARIABLE.LOG_DIR);
if (!fs.existsSync(logDirectory)) {
    fs.mkdirSync(logDirectory, { recursive: true });
}

const colorizeLevel = (level: string): string => {
    switch (level) {
        case "error":
            return chalk.red.bold(level.toUpperCase());
        case "warn":
            return chalk.yellow.bold(level.toUpperCase());
        case "info":
            return chalk.green.bold(level.toUpperCase());
        case "http":
            return chalk.cyan.bold(level.toUpperCase());
        case "debug":
            return chalk.magenta.bold(level.toUpperCase());
        default:
            return chalk.white.bold(level.toUpperCase());
    }
};

const consoleFormat = winston.format.combine(
    winston.format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
    winston.format.errors({ stack: true }),
    winston.format.printf(({ timestamp, level, message, stack, ...meta }) => {
        const metaString = Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : "";
        const content = stack ? `${message}\n${stack}` : message;
        return `${chalk.gray(String(timestamp))} [${colorizeLevel(level)}]: ${content}${metaString}`;
    }),
);

const fileFormat = winston.format.combine(winston.format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }), winston.format.errors({ stack: true }), winston.format.json());

const combinedRotateTransport = new DailyRotateFile({
    dirname: logDirectory,
    filename: "application-%DATE%.log",
    datePattern: "YYYY-MM-DD",
    zippedArchive: true,
    maxSize: "20m",
    maxFiles: "14d",
    format: fileFormat,
});

const errorRotateTransport = new DailyRotateFile({
    dirname: logDirectory,
    filename: "error-%DATE%.log",
    datePattern: "YYYY-MM-DD",
    level: "error",
    zippedArchive: true,
    maxSize: "20m",
    maxFiles: "30d",
    format: fileFormat,
});

export const logger = winston.createLogger({
    level: ENV_VARIABLE.LOG_LEVEL,
    defaultMeta: { service: ENV_VARIABLE.APP_NAME },
    transports: [
        new winston.transports.Console({
            format: consoleFormat,
        }),
        combinedRotateTransport,
        errorRotateTransport,
    ],
});
