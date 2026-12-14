export interface ICacheService {
    isEnabled(): boolean;
    get<T>(key: string): Promise<T | null>;
    set<T>(key: string, value: T, ttlSeconds?: number): Promise<boolean>;
    del(...keys: string[]): Promise<number>;
    delByPattern(pattern: string): Promise<number>;
    disconnect(): Promise<void>;
}
