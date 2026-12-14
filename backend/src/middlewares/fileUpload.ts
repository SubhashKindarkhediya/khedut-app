import fs from "node:fs";
import path from "node:path";
import type { Request } from "express";
import multer, { type FileFilterCallback, type StorageEngine } from "multer";
import { v4 as uuidv4 } from "uuid";
import { ENV_VARIABLE } from "../configs/env";
import { HTTP_STATUS } from "../constants/app";
import { ERROR_MESSAGES } from "../constants/errorMessages";
import { FILE_STORE } from "../constants/fileStore";
import { ApiError } from "../helpers/apiError";

const ensureUploadDir = (dirPath: string): void => {
    if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
    }
};

export const createDiskStorage = (subFolder = ""): StorageEngine => {
    return multer.diskStorage({
        destination: (_req: Request, _file: Express.Multer.File, cb) => {
            const targetDir = path.resolve(process.cwd(), ENV_VARIABLE.UPLOAD_DIR, subFolder);
            ensureUploadDir(targetDir);
            cb(null, targetDir);
        },
        filename: (_req: Request, file: Express.Multer.File, cb) => {
            const ext = path.extname(file.originalname);
            cb(null, `${Date.now()}-${uuidv4()}${ext}`);
        },
    });
};

export const createFileUploadMiddleware = (options?: { subFolder?: string; allowedMimeTypes?: readonly string[]; maxFileSizeBytes?: number }) => {
    const maxFileSizeBytes = options?.maxFileSizeBytes ?? ENV_VARIABLE.MAX_FILE_SIZE_MB * 1024 * 1024;
    const allowedMimeTypes = options?.allowedMimeTypes;

    const fileFilter = (_req: Request, file: Express.Multer.File, cb: FileFilterCallback): void => {
        if (!allowedMimeTypes || allowedMimeTypes.includes(file.mimetype)) {
            cb(null, true);
            return;
        }
        cb(new ApiError(HTTP_STATUS.BAD_REQUEST, `${ERROR_MESSAGES.INVALID_FILE_TYPE}: ${file.mimetype}`));
    };

    return multer({
        storage: createDiskStorage(options?.subFolder),
        limits: {
            fileSize: maxFileSizeBytes,
            files: FILE_STORE.MAX_FILES_PER_REQUEST,
        },
        fileFilter,
    });
};

export const fileUpload = createFileUploadMiddleware();
