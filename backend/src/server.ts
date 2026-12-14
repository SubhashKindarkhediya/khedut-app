import path from "node:path";
import compression from "compression";
import cors from "cors";
import express, { type Application, type Request, type Response } from "express";
import { ENV_VARIABLE } from "./configs/env";
import { HTTP_STATUS } from "./constants/app";
import { ERROR_MESSAGES } from "./constants/errorMessages";
import { SUCCESS_MESSAGES } from "./constants/successMessages";
import { ApiError } from "./helpers/apiError";
import { headerMapper } from "./helpers/headerMapper";
import { sendSuccessResponse } from "./helpers/utils";
import { errorConverter, errorHandler } from "./middlewares/error";
import { apiLogger } from "./middlewares/logger";
import { apiRateLimit } from "./middlewares/security";
import v1Router from "./routes/api/v1";

export const createApp = (): Application => {
    const app = express();

    app.use(
        cors({
            origin: ENV_VARIABLE.CORS_ORIGIN === "*" ? true : ENV_VARIABLE.CORS_ORIGIN.split(","),
            credentials: true,
        }),
    );

    app.use(express.json({ limit: "100mb" }));
    app.use(express.urlencoded({ limit: "100mb", extended: true }));
    app.use(compression());
    app.use(apiRateLimit);
    app.use(headerMapper);
    app.use(apiLogger);

    app.use("/public", express.static(path.resolve(process.cwd(), "public")));

    app.set("view engine", "ejs");
    app.set("views", path.resolve(process.cwd(), "htmlTemplates"));

    app.get("/", (_req: Request, res: Response) => {
        sendSuccessResponse(res, HTTP_STATUS.OK, SUCCESS_MESSAGES.HEALTH_CHECK_OK, {
            appName: ENV_VARIABLE.APP_NAME,
            environment: ENV_VARIABLE.NODE_ENV,
            timestamp: new Date().toISOString(),
        });
    });

    app.use(ENV_VARIABLE.API_PREFIX, v1Router);

    app.use((_req: Request, _res: Response, next) => {
        next(new ApiError(HTTP_STATUS.NOT_FOUND, ERROR_MESSAGES.NOT_FOUND));
    });

    app.use(errorConverter);
    app.use(errorHandler);

    return app;
};
