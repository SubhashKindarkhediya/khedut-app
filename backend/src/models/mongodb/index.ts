import mongoose from "mongoose";
import { ENV_VARIABLE } from "../../configs/env";
import { logger } from "../../configs/logger";
import { addDefaultAttributesPlugin } from "./plugin/addDefaultAttributesPlugin";
import { transformIdInQueryPlugin } from "./plugin/transformIdInQueryPlugin";
import { transformIdInResponsePlugin } from "./plugin/transformIdInResponsePlugin";

mongoose.plugin(addDefaultAttributesPlugin);
mongoose.plugin(transformIdInQueryPlugin);
mongoose.plugin(transformIdInResponsePlugin);

export const connectMongoDb = async (): Promise<typeof mongoose> => {
    mongoose.set("strictQuery", true);
    const connection = await mongoose.connect(ENV_VARIABLE.MONGO_URI, {
        serverSelectionTimeoutMS: 5000,
    });
    logger.info(`MongoDB connected successfully to ${connection.connection.host}:${connection.connection.port}/${connection.connection.name}`);
    return connection;
};
