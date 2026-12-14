export interface ICommonTimestamps {
    createdAt?: string;
    updatedAt?: string;
    deletedAt?: string | null;
}

export interface IApiResponse<T> {
    success: boolean;
    statusCode: number;
    message: string;
    data: T;
}

export interface IApiErrorResponse {
    success: false;
    statusCode: number;
    message: string;
    error?: unknown;
}

export interface IPaginatedData<T> {
    records: T[];
    totalRecords: number;
    totalPages: number;
    currentPage: number;
    limit: number;
}
