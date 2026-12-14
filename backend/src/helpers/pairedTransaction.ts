import mongoose, { type ClientSession } from "mongoose";
import type { Transaction } from "sequelize";
import { logger } from "../configs/logger";
import { sequelize } from "../models/psql";

export interface IPairedTransactionContext {
    sqlTransaction: Transaction;
    mongoSession?: ClientSession;
    isMongoTransactionSupported: boolean;
    registerMongoCompensator: (fn: () => Promise<void>) => void;
}

const detectMongoReplicaSet = async (): Promise<boolean> => {
    try {
        const db = mongoose.connection.db;
        if (!db) {
            return false;
        }
        const hello = await db.admin().command({ hello: 1 });
        return Boolean(hello?.setName);
    } catch {
        return false;
    }
};

/**
 * Coordinates PostgreSQL and MongoDB writes inside a paired transaction when MongoDB runs
 * as a replica set, or safely falls back to compensating Mongo rollback in standalone mode.
 */
export const runPairedTransaction = async <T>(work: (ctx: IPairedTransactionContext) => Promise<T>): Promise<T> => {
    const isMongoTransactionSupported = await detectMongoReplicaSet();
    const sqlTransaction = await sequelize.transaction();
    const mongoSession = await mongoose.startSession();
    const compensators: Array<() => Promise<void>> = [];

    let mongoTxStarted = false;
    if (isMongoTransactionSupported) {
        mongoSession.startTransaction();
        mongoTxStarted = true;
    }

    try {
        const result = await work({
            sqlTransaction,
            mongoSession: mongoTxStarted ? mongoSession : undefined,
            isMongoTransactionSupported: mongoTxStarted,
            registerMongoCompensator: (fn: () => Promise<void>) => {
                compensators.push(fn);
            },
        });

        if (mongoTxStarted) {
            await mongoSession.commitTransaction();
        }
        await sqlTransaction.commit();

        return result;
    } catch (error) {
        try {
            await sqlTransaction.rollback();
        } catch (rollbackError) {
            logger.error("Failed to rollback SQL transaction", rollbackError);
        }

        if (mongoTxStarted) {
            try {
                await mongoSession.abortTransaction();
            } catch (abortError) {
                logger.error("Failed to abort MongoDB transaction", abortError);
            }
        } else {
            for (let i = compensators.length - 1; i >= 0; i--) {
                try {
                    await compensators[i]();
                } catch (compError) {
                    logger.error("Failed to run standalone MongoDB compensator", compError);
                }
            }
        }

        throw error;
    } finally {
        await mongoSession.endSession();
    }
};
