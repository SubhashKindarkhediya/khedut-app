import type { SchemaMap } from "joi";

export interface TApiResponse<T = unknown> {
    success: boolean;
    statusCode: number;
    message: string;
    data?: T;
    error?: unknown;
}

export type TSortDirection = "ASC" | "DESC" | "asc" | "desc" | 1 | -1;

export type TOrderPair = [string, "ASC" | "DESC"];

export interface TPaginationOptions {
    page?: number;
    limit?: number;
    search?: string;
    isPaginate?: boolean;
    order?: TOrderPair[];
    sort?: string | Record<string, 1 | -1> | TOrderPair[];
}

export type TFilterReqData<T> = {
    [K in keyof T]?: T[K] | T[K][];
} & TPaginationOptions;

export interface TPaginatedResult<T> {
    limit: number;
    totalRecords: number;
    totalPages: number;
    hasPreviousPage: boolean;
    currentPage: number;
    hasNextPage: boolean;
    recordList: T[];
}

export interface SchemaRules<TModel = Record<string, unknown>> {
    required?: Array<Extract<keyof TModel, string> | string>;
    optional?: Array<Extract<keyof TModel, string> | string>;
    allowNull?: Array<Extract<keyof TModel, string> | string>;
    forbidden?: Array<Extract<keyof TModel, string> | string>;
    singleOrArray?: Array<Extract<keyof TModel, string> | string>;
    singleOrArrayOrNull?: Array<Extract<keyof TModel, string> | string>;
    nestedRequired?: string[];
    customFields?: SchemaMap;
}

export interface CrudValidatorRules<TModel = Record<string, unknown>> {
    create?: SchemaRules<TModel>;
    update?: SchemaRules<TModel>;
    delete?: SchemaRules<TModel>;
    getById?: SchemaRules<TModel>;
    getAll?: SchemaRules<TModel>;
    getAllWithPagination?: SchemaRules<TModel>;
}

export interface TAuthenticatedUser {
    id: string;
    phone?: string;
    language?: string;
    userType?: string;
    status?: string;
    email?: string;
    role?: string;
    [key: string]: unknown;
}

export interface TCustomHeaders {
    requestId?: string;
    deviceType?: string;
    appVersion?: string;
    timezone?: string;
    language?: string;
    ipAddress?: string;
    userAgent?: string;
}
