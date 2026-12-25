import type { NextFunction, Request, Response } from "express";
import { ENV_VARIABLE } from "../configs/env";
import { HTTP_STATUS } from "../constants/app";
import { ERROR_MESSAGES } from "../constants/errorMessages";
import { FILE_STORE } from "../constants/fileStore";
import { ApiError } from "../helpers/apiError";
import { sendSuccessResponse } from "../helpers/utils";

export const uploadController = {
    uploadImage: (req: Request, res: Response, next: NextFunction): void => {
        try {
            if (!req.file) {
                throw new ApiError(HTTP_STATUS.BAD_REQUEST, ERROR_MESSAGES.FILE_UPLOAD_ERROR);
            }
            const cleanUploadDir = ENV_VARIABLE.UPLOAD_DIR.replace(/^\/+|\/+$/g, "");
            const relativePath = `/${cleanUploadDir}/${FILE_STORE.UPLOAD_SUBFOLDERS.IMAGES}/${req.file.filename}`;

            sendSuccessResponse(res, HTTP_STATUS.CREATED, "Image uploaded successfully", {
                url: relativePath,
                filename: req.file.filename,
                mimeType: req.file.mimetype,
                size: req.file.size,
            });
        } catch (error) {
            next(error);
        }
    },
};
