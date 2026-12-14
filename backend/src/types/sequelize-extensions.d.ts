import type { BulkCreateOptions, CreateOptions, DestroyOptions, Model, ModelStatic, UpdateOptions } from "sequelize";

export interface ISequelizeUserTrackingOptions {
    userId?: string;
}

export type TCreateOptionsWithUser<TAttributes = unknown> = CreateOptions<TAttributes> & ISequelizeUserTrackingOptions;

export type TBulkCreateOptionsWithUser<TAttributes = unknown> = BulkCreateOptions<TAttributes> & ISequelizeUserTrackingOptions;

export type TUpdateOptionsWithUser<TAttributes = unknown> = Omit<UpdateOptions<TAttributes>, "where"> & ISequelizeUserTrackingOptions;

export type TDestroyOptionsWithUser<TAttributes = unknown> = DestroyOptions<TAttributes> & ISequelizeUserTrackingOptions;

export interface IAssociableModel<M extends Model = Model> extends ModelStatic<M> {
    associate?: (db: Record<string, ModelStatic<Model>>) => void;
    addHooks?: (db: Record<string, ModelStatic<Model>>) => void;
}
