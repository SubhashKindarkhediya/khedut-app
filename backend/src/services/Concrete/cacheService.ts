import Redis from "ioredis";
import { singleton } from "tsyringe";
import { ENV_VARIABLE } from "../../configs/env";
import { logger } from "../../configs/logger";
import type { ICacheService } from "../Contracts/ICacheService";

@singleton()
export class CacheService implements ICacheService {
    private client: Redis | null = null;
    private isRedisHealthy = false;
    private connectAttempted = false;

    constructor() {
        if (ENV_VARIABLE.REDIS_ENABLED) {
            this.initClient();
        }
    }

    private initClient(): void {
        try {
            const client = new Redis({
                host: ENV_VARIABLE.REDIS_HOST,
                port: ENV_VARIABLE.REDIS_PORT,
                ...(ENV_VARIABLE.REDIS_PASSWORD ? { password: ENV_VARIABLE.REDIS_PASSWORD } : {}),
                db: ENV_VARIABLE.REDIS_DB,
                lazyConnect: true,
                enableOfflineQueue: false,
                maxRetriesPerRequest: 1,
                connectTimeout: 2000,
                retryStrategy: (times: number) => {
                    if (times > 3) {
                        return null;
                    }
                    return Math.min(times * 200, 1000);
                },
            });

            client.on("ready", () => {
                this.isRedisHealthy = true;
                logger.info(`Redis connected successfully to ${ENV_VARIABLE.REDIS_HOST}:${ENV_VARIABLE.REDIS_PORT}`);
            });

            client.on("end", () => {
                this.isRedisHealthy = false;
            });

            client.on("error", (err: Error) => {
                this.isRedisHealthy = false;
                logger.warn(`Redis cache unavailable (falling back to DB): ${err.message}`);
            });

            this.client = client;
        } catch (error) {
            logger.warn("Failed to initialize Redis client; continuing without cache", error);
            this.client = null;
        }
    }

    private async ensureReady(): Promise<boolean> {
        if (!ENV_VARIABLE.REDIS_ENABLED || !this.client) {
            return false;
        }

        if (this.client.status === "ready") {
            return true;
        }

        if (!this.connectAttempted && this.client.status === "wait") {
            this.connectAttempted = true;
            try {
                await this.client.connect();
                this.isRedisHealthy = (this.client.status as string) === "ready";
                return this.isRedisHealthy;
            } catch {
                this.isRedisHealthy = false;
                return false;
            }
        }

        return this.isRedisHealthy;
    }

    isEnabled(): boolean {
        return ENV_VARIABLE.REDIS_ENABLED && Boolean(this.client);
    }

    async get<T>(key: string): Promise<T | null> {
        try {
            if (!(await this.ensureReady()) || !this.client) {
                return null;
            }
            const raw = await this.client.get(key);
            if (!raw) {
                return null;
            }
            return JSON.parse(raw) as T;
        } catch (error) {
            logger.warn(`Redis GET failed for key "${key}"`, error);
            return null;
        }
    }

    async set<T>(key: string, value: T, ttlSeconds: number = ENV_VARIABLE.REDIS_TTL_SECONDS): Promise<boolean> {
        try {
            if (!(await this.ensureReady()) || !this.client) {
                return false;
            }
            const payload = JSON.stringify(value);
            await this.client.set(key, payload, "EX", Math.max(1, Math.floor(ttlSeconds)));
            return true;
        } catch (error) {
            logger.warn(`Redis SET failed for key "${key}"`, error);
            return false;
        }
    }

    async del(...keys: string[]): Promise<number> {
        const cleanKeys = keys.filter((key) => typeof key === "string" && key.length > 0);
        if (cleanKeys.length === 0) {
            return 0;
        }
        try {
            if (!(await this.ensureReady()) || !this.client) {
                return 0;
            }
            return await this.client.del(...cleanKeys);
        } catch (error) {
            logger.warn("Redis DEL failed", error);
            return 0;
        }
    }

    async delByPattern(pattern: string): Promise<number> {
        try {
            if (!(await this.ensureReady()) || !this.client) {
                return 0;
            }
            const client = this.client;
            const matchedKeys: string[] = [];
            let cursor = "0";

            do {
                const [nextCursor, keys] = await client.scan(cursor, "MATCH", pattern, "COUNT", 100);
                cursor = nextCursor;
                if (keys.length > 0) {
                    matchedKeys.push(...keys);
                }
            } while (cursor !== "0");

            if (matchedKeys.length === 0) {
                return 0;
            }
            return await client.del(...matchedKeys);
        } catch (error) {
            logger.warn(`Redis delByPattern failed for "${pattern}"`, error);
            return 0;
        }
    }

    async disconnect(): Promise<void> {
        if (!this.client) {
            return;
        }
        try {
            if (this.client.status === "ready" || this.client.status === "connecting") {
                await this.client.quit();
            } else {
                this.client.disconnect();
            }
        } catch {
            this.client.disconnect();
        } finally {
            this.isRedisHealthy = false;
        }
    }
}
