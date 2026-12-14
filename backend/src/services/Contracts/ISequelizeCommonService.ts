import type { Attributes, CountOptions, CreationAttributes, FindOptions, Identifier, Model, Order, WhereOptions } from "sequelize";
import type { TPaginatedResult } from "../../types/commonType";
import type { TBulkCreateOptionsWithUser, TCreateOptionsWithUser, TDestroyOptionsWithUser, TUpdateOptionsWithUser } from "../../types/sequelize-extensions";

export interface ISequelizePaginationFindOptions<M extends Model> extends FindOptions<Attributes<M>> {
    page?: number;
    limit?: number;
    order?: Order;
}

export interface ISequelizeFilterResult<M extends Model, TAttributes = Attributes<M>> {
    where: WhereOptions<TAttributes>;
    options: ISequelizePaginationFindOptions<M>;
}

export interface ISequelizeCommonService<M extends Model> {
    findByPk(identifier: Identifier, options?: FindOptions<Attributes<M>>): Promise<M | null>;
    findAll(where?: WhereOptions<Attributes<M>>, options?: FindOptions<Attributes<M>>): Promise<M[]>;
    findOne(where: WhereOptions<Attributes<M>>, options?: FindOptions<Attributes<M>>): Promise<M | null>;
    findAllWithPagination(where?: WhereOptions<Attributes<M>>, options?: ISequelizePaginationFindOptions<M>): Promise<TPaginatedResult<M>>;
    create(createData: CreationAttributes<M>, options?: TCreateOptionsWithUser<Attributes<M>>): Promise<M>;
    bulkCreate(createData: CreationAttributes<M>[], options?: TBulkCreateOptionsWithUser<Attributes<M>>): Promise<M[]>;
    update(where: WhereOptions<Attributes<M>>, updateData: Partial<Attributes<M>>, options?: TUpdateOptionsWithUser<Attributes<M>>): Promise<[affectedCount: number, affectedRows?: M[]]>;
    upsert(
        conflictWhere: WhereOptions<Attributes<M>>,
        updateData: CreationAttributes<M>,
        options?: TCreateOptionsWithUser<Attributes<M>> & TUpdateOptionsWithUser<Attributes<M>>,
    ): Promise<{ record: M; created: boolean }>;
    delete(where: WhereOptions<Attributes<M>>, options?: TDestroyOptionsWithUser<Attributes<M>>): Promise<number>;
    count(where?: WhereOptions<Attributes<M>>, options?: CountOptions<Attributes<M>>): Promise<number>;
}
