import { ENV_VARIABLE } from "../../configs/env";
import { logger } from "../../configs/logger";
import { HTTP_STATUS, MANDI_DEFAULT_STATE } from "../../constants/app";
import { MANDI_ERROR_MESSAGES } from "../../constants/errorMessages";
import { ApiError } from "../../helpers/apiError";
import type { TRawAgmarknetRecord } from "../../types";
import { formatIsoToDdMmYyyy, parseRawAgmarknetRow } from "./mandiMappings";

export interface IFetchStatePricesOptions {
    resourceId?: string;
    state?: string;
    arrivalDateIso?: string;
    pageSize?: number;
    maxPages?: number;
}

export interface IFetchStatePricesResult {
    resourceId: string;
    totalReported: number;
    records: TRawAgmarknetRecord[];
    skippedCount: number;
    pagesFetched: number;
}

export interface IMandiDataProvider {
    fetchGujaratPrices(options?: IFetchStatePricesOptions): Promise<IFetchStatePricesResult>;
}

export type TFetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

interface IDataGovResponse {
    status?: string;
    message?: string;
    total?: number | string;
    count?: number | string;
    records?: Record<string, unknown>[];
}

const DEFAULT_PAGE_SIZE = 1000;
const DEFAULT_MAX_PAGES = 100;

export class DataGovAgmarknetProvider implements IMandiDataProvider {
    constructor(
        private readonly config: {
            apiKey?: string;
            baseUrl?: string;
            dailyResourceId?: string;
            varietyResourceId?: string;
            timeoutMs?: number;
            maxRetries?: number;
        } = {},
        private readonly fetchFn: TFetchLike = fetch,
    ) {}

    private get apiKey(): string {
        return this.config.apiKey ?? ENV_VARIABLE.DATA_GOV_IN_API_KEY;
    }

    private get baseUrl(): string {
        return (this.config.baseUrl ?? ENV_VARIABLE.DATA_GOV_IN_BASE_URL).replace(/\/+$/, "");
    }

    private get dailyResourceId(): string {
        return this.config.dailyResourceId ?? ENV_VARIABLE.DATA_GOV_IN_DAILY_RESOURCE_ID;
    }

    private get varietyResourceId(): string {
        return this.config.varietyResourceId ?? ENV_VARIABLE.DATA_GOV_IN_VARIETY_RESOURCE_ID;
    }

    private get timeoutMs(): number {
        return this.config.timeoutMs ?? ENV_VARIABLE.MANDI_SYNC_TIMEOUT_MS;
    }

    private get maxRetries(): number {
        return this.config.maxRetries ?? ENV_VARIABLE.MANDI_SYNC_MAX_RETRIES;
    }

    private isVarietyResource(resourceId: string): boolean {
        return resourceId === this.varietyResourceId;
    }

    private buildUrl(resourceId: string, state: string, offset: number, limit: number, arrivalDateIso?: string): string {
        const params = new URLSearchParams();
        params.set("api-key", this.apiKey);
        params.set("format", "json");
        params.set("offset", String(offset));
        params.set("limit", String(limit));

        // Resource 9ef84268 uses lowercase filter keys; 35985678 uses PascalCase keys
        if (this.isVarietyResource(resourceId)) {
            params.set("filters[State]", state);
            if (arrivalDateIso) {
                params.set("filters[Arrival_Date]", formatIsoToDdMmYyyy(arrivalDateIso));
            }
        } else {
            params.set("filters[state]", state);
            if (arrivalDateIso) {
                params.set("filters[arrival_date]", formatIsoToDdMmYyyy(arrivalDateIso));
            }
        }

        return `${this.baseUrl}/${encodeURIComponent(resourceId)}?${params.toString()}`;
    }

    private async sleep(ms: number): Promise<void> {
        await new Promise((resolve) => setTimeout(resolve, ms));
    }

    private async fetchPageWithRetry(url: string): Promise<IDataGovResponse> {
        let attempt = 0;
        let lastError: unknown = null;

        while (attempt <= this.maxRetries) {
            try {
                const response = await this.fetchFn(url, {
                    method: "GET",
                    headers: { Accept: "application/json" },
                    signal: AbortSignal.timeout(this.timeoutMs),
                });

                if (response.status === HTTP_STATUS.TOO_MANY_REQUESTS) {
                    const retryAfterHeader = response.headers?.get?.("retry-after");
                    const retryAfterSec = retryAfterHeader ? Number(retryAfterHeader) : 0;
                    const delayMs = Number.isFinite(retryAfterSec) && retryAfterSec > 0 ? retryAfterSec * 1000 : Math.min(8000, 1000 * 2 ** attempt);

                    if (attempt < this.maxRetries) {
                        logger.warn(`data.gov.in rate limit hit (429), retrying in ${delayMs}ms (attempt ${attempt + 1})`);
                        await this.sleep(delayMs);
                        attempt += 1;
                        continue;
                    }
                    throw new ApiError(HTTP_STATUS.TOO_MANY_REQUESTS, "data.gov.in rate limit exceeded");
                }

                if (response.status >= 500 && attempt < this.maxRetries) {
                    const delayMs = Math.min(5000, 800 * 2 ** attempt);
                    logger.warn(`data.gov.in server error (${response.status}), retrying in ${delayMs}ms`);
                    await this.sleep(delayMs);
                    attempt += 1;
                    continue;
                }

                if (!response.ok) {
                    const bodySnippet = (await response.text()).slice(0, 300);
                    throw new ApiError(HTTP_STATUS.BAD_REQUEST, `data.gov.in API returned HTTP ${response.status}: ${bodySnippet}`);
                }

                const json = (await response.json()) as IDataGovResponse;
                if (!json || typeof json !== "object" || !Array.isArray(json.records)) {
                    throw new ApiError(HTTP_STATUS.BAD_REQUEST, "Invalid data.gov.in API response payload");
                }

                return json;
            } catch (error) {
                lastError = error;
                const isApiErrorClient = error instanceof ApiError && error.statusCode >= 400 && error.statusCode < 500 && error.statusCode !== HTTP_STATUS.TOO_MANY_REQUESTS;
                if (isApiErrorClient || attempt >= this.maxRetries) {
                    throw error;
                }

                const delayMs = Math.min(5000, 700 * 2 ** attempt);
                logger.warn(`data.gov.in request failed, retrying in ${delayMs}ms (attempt ${attempt + 1})`, {
                    error: error instanceof Error ? error.message : String(error),
                });
                await this.sleep(delayMs);
                attempt += 1;
            }
        }

        throw lastError instanceof Error ? lastError : new Error(MANDI_ERROR_MESSAGES.SYNC_FAILED);
    }

    async fetchGujaratPrices(options: IFetchStatePricesOptions = {}): Promise<IFetchStatePricesResult> {
        if (!this.apiKey?.trim()) {
            throw new ApiError(HTTP_STATUS.INTERNAL_SERVER_ERROR, MANDI_ERROR_MESSAGES.API_KEY_MISSING);
        }

        const resourceId = options.resourceId || (options.arrivalDateIso ? this.varietyResourceId : this.dailyResourceId);
        const state = options.state || MANDI_DEFAULT_STATE;
        const pageSize = Math.max(1, Math.min(1000, options.pageSize ?? DEFAULT_PAGE_SIZE));
        const maxPages = Math.max(1, options.maxPages ?? DEFAULT_MAX_PAGES);

        const records: TRawAgmarknetRecord[] = [];
        let skippedCount = 0;
        let totalReported = 0;
        let offset = 0;
        let pagesFetched = 0;

        while (pagesFetched < maxPages) {
            const url = this.buildUrl(resourceId, state, offset, pageSize, options.arrivalDateIso);
            const payload = await this.fetchPageWithRetry(url);
            pagesFetched += 1;

            const batch = payload.records ?? [];
            const apiTotal = Number(payload.total ?? batch.length);
            if (Number.isFinite(apiTotal) && apiTotal > totalReported) {
                totalReported = apiTotal;
            }

            if (batch.length === 0) {
                break;
            }

            for (const rawRow of batch) {
                const parsed = parseRawAgmarknetRow(rawRow, resourceId);
                if (!parsed) {
                    skippedCount += 1;
                    continue;
                }
                records.push(parsed);
            }

            offset += batch.length;
            if (apiTotal > 0 && offset >= apiTotal) {
                break;
            }
        }

        return {
            resourceId,
            totalReported,
            records,
            skippedCount,
            pagesFetched,
        };
    }
}
