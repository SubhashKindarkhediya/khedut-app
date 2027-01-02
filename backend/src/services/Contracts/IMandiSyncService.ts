import type { MANDI_SYNC_TRIGGER } from "../../constants/app";
import type { IMandiSyncLogAttributes } from "../../interfaces";
import type { TMandiSyncResult, TMandiSyncTriggerPayload, TPaginatedResult } from "../../types";

export interface IMandiSyncService {
    ensureSeedCommodities(): Promise<void>;
    isSyncInProgress(): boolean;
    syncGujaratPrices(triggerType?: MANDI_SYNC_TRIGGER, triggeredByUserId?: string | null, payload?: TMandiSyncTriggerPayload): Promise<TMandiSyncResult>;
    backfillRecentDays(days: number, triggeredByUserId?: string | null): Promise<TMandiSyncResult[]>;
    getSyncLogs(page?: number, limit?: number): Promise<TPaginatedResult<IMandiSyncLogAttributes>>;
}
