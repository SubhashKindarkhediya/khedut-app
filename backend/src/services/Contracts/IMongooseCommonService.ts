import type { ClientSession, FilterQuery, PipelineStage, PopulateOptions, QueryOptions, UpdateQuery, UpdateWithAggregationPipeline } from "mongoose";
import type { TOrderPair, TPaginatedResult } from "../../types/commonType";

export type TMongooseSortInput = string | Record<string, 1 | -1 | "asc" | "desc" | "ascending" | "descending"> | TOrderPair[];

export interface IMongooseFindOptions<T = unknown> extends Omit<QueryOptions<T>, "sort"> {
    sort?: TMongooseSortInput;
    order?: TOrderPair[];
    page?: number;
    limit?: number;
    select?: string | string[] | Record<string, 0 | 1>;
    session?: ClientSession;
    lean?: boolean;
}

export interface IMongooseWriteOptions {
    userId?: string;
    session?: ClientSession;
}

export type TPopulateInput = string | PopulateOptions | Array<string | PopulateOptions>;

export interface IMongooseCommonService<T> {
    findAll(filter: FilterQuery<T>, options?: IMongooseFindOptions<T>, populate?: TPopulateInput): Promise<T[]>;
    findOne(filter: FilterQuery<T>, options?: IMongooseFindOptions<T>, populate?: TPopulateInput): Promise<T | null>;
    findById(id: string, options?: IMongooseFindOptions<T>, populate?: TPopulateInput): Promise<T | null>;
    findAllWithPagination(filter: FilterQuery<T>, options?: IMongooseFindOptions<T>, populate?: TPopulateInput): Promise<TPaginatedResult<T>>;
    count(filter: FilterQuery<T>): Promise<number>;
    create(createData: Partial<T>, options?: IMongooseWriteOptions): Promise<T>;
    bulkCreate(createData: Partial<T>[], options?: IMongooseWriteOptions): Promise<T[]>;
    update(filter: FilterQuery<T>, updateData: UpdateQuery<T> | UpdateWithAggregationPipeline, options?: IMongooseWriteOptions): Promise<T | null>;
    upsert(filter: FilterQuery<T>, updateData: UpdateQuery<T>, options?: IMongooseWriteOptions): Promise<T | null>;
    delete(filter: FilterQuery<T>, options?: IMongooseWriteOptions): Promise<{ deletedCount: number }>;
    hardDelete(filter: FilterQuery<T>, options?: { session?: ClientSession }): Promise<{ deletedCount: number }>;
    aggregate<R = Record<string, unknown>>(pipeline: PipelineStage[]): Promise<R[]>;
}
