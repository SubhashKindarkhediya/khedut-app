import Redis from "ioredis";
import { singleton } from "tsyringe";
import { ENV_VARIABLE } from "../../configs/env";
import { logger } from "../../configs/logger";
import type { ICacheService } from "../Contracts/ICacheService";

@singleton()
export class CacheService implements ICacheService {
    private static readonly MAX_MEMORY_ENTRIES = 500;
    private client: Redis | null = null;
    private isRedisHealthy = false;
    private connectAttempted = false;
    private memoryFallback = new Map<string, { raw: string; expiresAt: number }>();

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

    private getMemoryEntry<T>(key: string): T | null {
        const entry = this.memoryFallback.get(key);
        if (!entry) {
            return null;
        }
        if (Date.now() >= entry.expiresAt) {
            this.memoryFallback.delete(key);
            return null;
        }
        return JSON.parse(entry.raw) as T;
    }

    private setMemoryEntry<T>(key: string, value: T, ttlSeconds: number): boolean {
        const safeTtlMs = Math.max(1, Math.floor(ttlSeconds)) * 1000;
        if (this.memoryFallback.size >= CacheService.MAX_MEMORY_ENTRIES && !this.memoryFallback.has(key)) {
            const oldestKey = this.memoryFallback.keys().next().value;
            if (oldestKey !== undefined) {
                this.memoryFallback.delete(oldestKey);
            }
        }
        this.memoryFallback.set(key, {
            raw: JSON.stringify(value),
            expiresAt: Date.now() + safeTtlMs,
        });
        return true;
    }

    isEnabled(): boolean {
        return ENV_VARIABLE.REDIS_ENABLED && Boolean(this.client);
    }

    async get<T>(key: string): Promise<T | null> {
        try {
            if (!(await this.ensureReady()) || !this.client) {
                return this.getMemoryEntry<T>(key);
            }
            const raw = await this.client.get(key);
            if (!raw) {
                return null;
            }
            return JSON.parse(raw) as T;
        } catch (error) {
            logger.warn(`Redis GET failed for key "${key}"`, error);
            return this.getMemoryEntry<T>(key);
        }
    }

    async set<T>(key: string, value: T, ttlSeconds: number = ENV_VARIABLE.REDIS_TTL_SECONDS): Promise<boolean> {
        try {
            if (!(await this.ensureReady()) || !this.client) {
                return this.setMemoryEntry(key, value, ttlSeconds);
            }
            const payload = JSON.stringify(value);
            await this.client.set(key, payload, "EX", Math.max(1, Math.floor(ttlSeconds)));
            return true;
        } catch (error) {
            logger.warn(`Redis SET failed for key "${key}"`, error);
            return this.setMemoryEntry(key, value, ttlSeconds);
        }
    }

    async del(...keys: string[]): Promise<number> {
        const cleanKeys = keys.filter((key) => typeof key === "string" && key.length > 0);
        if (cleanKeys.length === 0) {
            return 0;
        }
        let memoryDeleted = 0;
        for (const key of cleanKeys) {
            if (this.memoryFallback.delete(key)) {
                memoryDeleted += 1;
            }
        }
        try {
            if (!(await this.ensureReady()) || !this.client) {
                return memoryDeleted;
            }
            return await this.client.del(...cleanKeys);
        } catch (error) {
            logger.warn("Redis DEL failed", error);
            return memoryDeleted;
        }
    }

    async delByPattern(pattern: string): Promise<number> {
        const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
        const regex = new RegExp(`^${escaped}$`);
        let memoryDeleted = 0;
        for (const key of this.memoryFallback.keys()) {
            if (regex.test(key)) {
                this.memoryFallback.delete(key);
                memoryDeleted += 1;
            }
        }
        try {
            if (!(await this.ensureReady()) || !this.client) {
                return memoryDeleted;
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
                return memoryDeleted;
            }
            return await client.del(...matchedKeys);
        } catch (error) {
            logger.warn(`Redis delByPattern failed for "${pattern}"`, error);
            return memoryDeleted;
        }
    }

    async disconnect(): Promise<void> {
        this.memoryFallback.clear();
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
