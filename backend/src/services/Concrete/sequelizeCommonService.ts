import type { Attributes, CountOptions, CreationAttributes, FindOptions, Identifier, Model, ModelStatic, WhereOptions } from "sequelize";
import { PAGINATION, PAGINATION_ORDER } from "../../constants/app";
import { customPagination } from "../../helpers/utils";
import type { TPaginatedResult } from "../../types/commonType";
import type { TBulkCreateOptionsWithUser, TCreateOptionsWithUser, TDestroyOptionsWithUser, TUpdateOptionsWithUser } from "../../types/sequelize-extensions";
import type { ISequelizeCommonService, ISequelizePaginationFindOptions } from "../Contracts/ISequelizeCommonService";

export class SequelizeCommonService<M extends Model> implements ISequelizeCommonService<M> {
    protected readonly model: ModelStatic<M>;

    constructor(model: ModelStatic<M>) {
        this.model = model;
    }

    public async findByPk(identifier: Identifier, options: FindOptions<Attributes<M>> = {}): Promise<M | null> {
        return this.model.findByPk(identifier, options);
    }

    public async findAll(where: WhereOptions<Attributes<M>> = {}, options: FindOptions<Attributes<M>> = {}): Promise<M[]> {
        return this.model.findAll({
            where,
            order: options.order ?? PAGINATION_ORDER,
            ...options,
        });
    }

    public async findOne(where: WhereOptions<Attributes<M>>, options: FindOptions<Attributes<M>> = {}): Promise<M | null> {
        return this.model.findOne({
            where,
            ...options,
        });
    }

    public async findAllWithPagination(where: WhereOptions<Attributes<M>> = {}, options: ISequelizePaginationFindOptions<M> = {}): Promise<TPaginatedResult<M>> {
        const { page = PAGINATION.DEFAULT_PAGE, limit = PAGINATION.DEFAULT_LIMIT, order = PAGINATION_ORDER, ...restOptions } = options;

        const safeLimit = Math.max(1, Number(limit) || PAGINATION.DEFAULT_LIMIT);
        const safePage = Math.max(1, Number(page) || PAGINATION.DEFAULT_PAGE);

        const totalRecords = await this.model.count({
            where,
            include: restOptions.include,
            distinct: true,
            transaction: restOptions.transaction,
            paranoid: restOptions.paranoid,
        });

        const totalPages = totalRecords === 0 ? 0 : Math.ceil(totalRecords / safeLimit);
        const currentPage = totalPages === 0 ? 1 : Math.min(safePage, totalPages);
        const offset = (currentPage - 1) * safeLimit;

        const recordList = await this.model.findAll({
            where,
            ...restOptions,
            limit: safeLimit,
            offset,
            order,
        });

        return customPagination<M>(totalRecords, currentPage, safeLimit, recordList);
    }

    public async create(createData: CreationAttributes<M>, options: TCreateOptionsWithUser<Attributes<M>> = {}): Promise<M> {
        const { userId, ...createOptions } = options;
        const payload: Record<string, unknown> = {
            ...(createData as Record<string, unknown>),
            ...(userId ? { createdBy: userId } : {}),
        };

        return this.model.create(payload as CreationAttributes<M>, createOptions);
    }

    public async bulkCreate(createData: CreationAttributes<M>[], options: TBulkCreateOptionsWithUser<Attributes<M>> = {}): Promise<M[]> {
        const { userId, ...bulkOptions } = options;
        const payloads = createData.map((item) => ({
            ...(item as Record<string, unknown>),
            ...(userId ? { createdBy: userId } : {}),
        }));

        return this.model.bulkCreate(payloads as CreationAttributes<M>[], bulkOptions);
    }

    public async update(
        where: WhereOptions<Attributes<M>>,
        updateData: Partial<Attributes<M>>,
        options: TUpdateOptionsWithUser<Attributes<M>> = {},
    ): Promise<[affectedCount: number, affectedRows?: M[]]> {
        const { userId, ...updateOptions } = options;
        const payload: Record<string, unknown> = {
            ...(updateData as Record<string, unknown>),
            ...(userId ? { updatedBy: userId } : {}),
        };

        const result = await this.model.update(payload as Partial<Attributes<M>>, {
            ...updateOptions,
            where,
            returning: true,
        });

        return result;
    }

    public async upsert(
        conflictWhere: WhereOptions<Attributes<M>>,
        updateData: CreationAttributes<M>,
        options: TCreateOptionsWithUser<Attributes<M>> & TUpdateOptionsWithUser<Attributes<M>> = {},
    ): Promise<{ record: M; created: boolean }> {
        const existing = await this.findOne(conflictWhere, {
            transaction: options.transaction,
        });

        if (existing) {
            await this.update(conflictWhere, updateData as Partial<Attributes<M>>, options);
            const updated = await this.findOne(conflictWhere, {
                transaction: options.transaction,
            });
            return { record: updated ?? existing, created: false };
        }

        const createdRecord = await this.create(updateData, options);
        return { record: createdRecord, created: true };
    }

    public async delete(where: WhereOptions<Attributes<M>>, options: TDestroyOptionsWithUser<Attributes<M>> = {}): Promise<number> {
        const { userId, ...destroyOptions } = options;

        if (userId && !destroyOptions.force && "deletedBy" in this.model.getAttributes()) {
            await this.model.update({ deletedBy: userId } as unknown as Partial<Attributes<M>>, {
                where,
                transaction: destroyOptions.transaction,
            });
        }

        return this.model.destroy({
            ...destroyOptions,
            where,
        });
    }

    public async count(where: WhereOptions<Attributes<M>> = {}, options: CountOptions<Attributes<M>> = {}): Promise<number> {
        return this.model.count({
            where,
            ...options,
        });
    }
}
