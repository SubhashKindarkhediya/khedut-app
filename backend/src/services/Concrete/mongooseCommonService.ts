import type { ClientSession, FilterQuery, Model, PipelineStage, PopulateOptions, Query, QueryOptions, UpdateQuery, UpdateWithAggregationPipeline } from "mongoose";
import { PAGINATION, PAGINATION_ORDER } from "../../constants/app";
import { customPagination } from "../../helpers/utils";
import type { TPaginatedResult } from "../../types/commonType";
import type { IMongooseCommonService, IMongooseFindOptions, IMongooseWriteOptions, TMongooseSortInput, TPopulateInput } from "../Contracts/IMongooseCommonService";

export class MongooseCommonService<T> implements IMongooseCommonService<T> {
    protected readonly model: Model<T>;

    constructor(model: Model<T>) {
        this.model = model;
    }

    protected normalizeSort(sortInput?: TMongooseSortInput): Record<string, 1 | -1> {
        if (!sortInput) {
            return this.normalizeSort(PAGINATION_ORDER);
        }

        if (Array.isArray(sortInput)) {
            const sortObj: Record<string, 1 | -1> = {};
            for (const pair of sortInput) {
                if (Array.isArray(pair) && pair.length >= 2) {
                    const [field, direction] = pair;
                    const dirUpper = String(direction).toUpperCase();
                    sortObj[field] = dirUpper === "ASC" || dirUpper === "1" ? 1 : -1;
                }
            }
            return Object.keys(sortObj).length > 0 ? sortObj : { createdAt: -1 };
        }

        if (typeof sortInput === "string") {
            const sortObj: Record<string, 1 | -1> = {};
            const tokens = sortInput
                .split(",")
                .map((token) => token.trim())
                .filter(Boolean);

            for (const token of tokens) {
                if (token.startsWith("-")) {
                    sortObj[token.slice(1)] = -1;
                } else {
                    sortObj[token] = 1;
                }
            }
            return Object.keys(sortObj).length > 0 ? sortObj : { createdAt: -1 };
        }

        const normalized: Record<string, 1 | -1> = {};
        for (const [key, val] of Object.entries(sortInput)) {
            if (val === 1 || val === "asc" || val === "ascending") {
                normalized[key] = 1;
            } else {
                normalized[key] = -1;
            }
        }
        return Object.keys(normalized).length > 0 ? normalized : { createdAt: -1 };
    }

    protected normalizeOptions(options: IMongooseFindOptions<T> = {}): {
        queryOptions: QueryOptions<T>;
        sortObj: Record<string, 1 | -1>;
        select?: string | string[] | Record<string, 0 | 1>;
        page: number;
        limit: number;
    } {
        const { sort, order, page = PAGINATION.DEFAULT_PAGE, limit = PAGINATION.DEFAULT_LIMIT, select, ...rest } = options;
        const sortObj = this.normalizeSort(sort ?? order);
        const queryOptions: QueryOptions<T> = {
            ...rest,
            sort: sortObj,
        };

        return {
            queryOptions,
            sortObj,
            select,
            page: Math.max(1, Number(page) || PAGINATION.DEFAULT_PAGE),
            limit: Math.max(1, Number(limit) || PAGINATION.DEFAULT_LIMIT),
        };
    }

    protected applyPopulate<R, D>(query: Query<R, D>, populate?: TPopulateInput): Query<R, D> {
        if (!populate) {
            return query;
        }
        if (typeof populate === "string") {
            return query.populate(populate);
        }
        return query.populate(populate as PopulateOptions | PopulateOptions[]);
    }

    public async findAll(filter: FilterQuery<T> = {}, options: IMongooseFindOptions<T> = {}, populate?: TPopulateInput): Promise<T[]> {
        const { queryOptions, select } = this.normalizeOptions(options);
        let query = this.model.find(filter, select, queryOptions);
        query = this.applyPopulate(query, populate);
        return (await query.exec()) as unknown as T[];
    }

    public async findOne(filter: FilterQuery<T>, options: IMongooseFindOptions<T> = {}, populate?: TPopulateInput): Promise<T | null> {
        const { queryOptions, select } = this.normalizeOptions(options);
        let query = this.model.findOne(filter, select, queryOptions);
        query = this.applyPopulate(query, populate);
        return (await query.exec()) as unknown as T | null;
    }

    public async findById(id: string, options: IMongooseFindOptions<T> = {}, populate?: TPopulateInput): Promise<T | null> {
        const { queryOptions, select } = this.normalizeOptions(options);
        let query = this.model.findOne({ _id: id } as FilterQuery<T>, select, queryOptions);
        query = this.applyPopulate(query, populate);
        return (await query.exec()) as unknown as T | null;
    }

    public async findAllWithPagination(filter: FilterQuery<T> = {}, options: IMongooseFindOptions<T> = {}, populate?: TPopulateInput): Promise<TPaginatedResult<T>> {
        const { queryOptions, select, page, limit } = this.normalizeOptions(options);
        const totalRecords = await this.model.countDocuments(filter).exec();
        const totalPages = totalRecords === 0 ? 0 : Math.ceil(totalRecords / limit);
        const currentPage = totalPages === 0 ? 1 : Math.min(page, totalPages);
        const skip = (currentPage - 1) * limit;

        let query = this.model.find(filter, select, {
            ...queryOptions,
            skip,
            limit,
        });
        query = this.applyPopulate(query, populate);
        const recordList = (await query.exec()) as unknown as T[];

        return customPagination<T>(totalRecords, currentPage, limit, recordList);
    }

    public async count(filter: FilterQuery<T> = {}): Promise<number> {
        return this.model.countDocuments(filter).exec();
    }

    public async create(createData: Partial<T>, options: IMongooseWriteOptions = {}): Promise<T> {
        const payload: Record<string, unknown> = {
            ...(createData as Record<string, unknown>),
            ...(options.userId ? { createdBy: options.userId } : {}),
        };

        const docs = await this.model.create([payload as T], options.session ? { session: options.session } : undefined);
        const created = docs[0];
        return created.toJSON() as unknown as T;
    }

    public async bulkCreate(createData: Partial<T>[], options: IMongooseWriteOptions = {}): Promise<T[]> {
        const payloads = createData.map((item) => ({
            ...(item as Record<string, unknown>),
            ...(options.userId ? { createdBy: options.userId } : {}),
        }));

        const created = await this.model.insertMany(payloads, {
            session: options.session,
        });
        return created.map((doc) => doc.toJSON() as unknown as T);
    }

    public async update(filter: FilterQuery<T>, updateData: UpdateQuery<T> | UpdateWithAggregationPipeline, options: IMongooseWriteOptions = {}): Promise<T | null> {
        const updated = await this.model
            .findOneAndUpdate(filter, updateData, {
                new: true,
                runValidators: true,
                session: options.session,
                ...(options.userId ? { userId: options.userId } : {}),
            } as QueryOptions<T>)
            .exec();

        return updated as unknown as T | null;
    }

    public async upsert(filter: FilterQuery<T>, updateData: UpdateQuery<T>, options: IMongooseWriteOptions = {}): Promise<T | null> {
        const payload = {
            ...(updateData as Record<string, unknown>),
        };

        const upserted = await this.model
            .findOneAndUpdate(
                filter,
                {
                    ...payload,
                    ...(options.userId ? { $setOnInsert: { createdBy: options.userId } } : {}),
                } as UpdateQuery<T>,
                {
                    new: true,
                    upsert: true,
                    runValidators: true,
                    setDefaultsOnInsert: true,
                    session: options.session,
                    ...(options.userId ? { userId: options.userId } : {}),
                } as QueryOptions<T>,
            )
            .exec();

        return upserted as unknown as T | null;
    }

    public async delete(filter: FilterQuery<T>, options: IMongooseWriteOptions = {}): Promise<{ deletedCount: number }> {
        const result = await this.model
            .updateMany(
                filter,
                {
                    $set: {
                        deletedAt: new Date(),
                        ...(options.userId ? { deletedBy: options.userId } : {}),
                    },
                } as UpdateQuery<T>,
                {
                    ...(options.session ? { session: options.session } : {}),
                    ...(options.userId ? { userId: options.userId } : {}),
                } as Record<string, unknown>,
            )
            .exec();

        return { deletedCount: result.modifiedCount ?? 0 };
    }

    public async hardDelete(filter: FilterQuery<T>, options: { session?: ClientSession } = {}): Promise<{ deletedCount: number }> {
        const result = await this.model
            .deleteMany(filter, {
                session: options.session,
            })
            .exec();

        return { deletedCount: result.deletedCount ?? 0 };
    }

    public async aggregate<R = Record<string, unknown>>(pipeline: PipelineStage[]): Promise<R[]> {
        return this.model.aggregate<R>(pipeline).exec();
    }
}
