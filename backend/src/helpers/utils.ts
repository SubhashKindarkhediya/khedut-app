import ejs from "ejs";
import type { Request, Response } from "express";
import path from "path";
import type { Order } from "sequelize";
import { APP_LANGUAGE, PAGINATION, PAGINATION_ORDER, USER_TYPE } from "../constants/app";
import type { TApiResponse, TPaginatedResult } from "../types/commonType";

export const normalizeToArray = <T>(value: T | T[] | null | undefined): T[] => {
    if (value === null || value === undefined) {
        return [];
    }
    return Array.isArray(value) ? value : [value];
};

export const customPagination = <T>(totalRecords: number, page: number = PAGINATION.DEFAULT_PAGE, limit: number = PAGINATION.DEFAULT_LIMIT, recordList: T[] = []): TPaginatedResult<T> => {
    const safeLimit = Math.max(1, Number(limit) || PAGINATION.DEFAULT_LIMIT);
    const safePage = Math.max(1, Number(page) || PAGINATION.DEFAULT_PAGE);
    const totalPages = totalRecords === 0 ? 0 : Math.ceil(totalRecords / safeLimit);
    const currentPage = totalPages === 0 ? 1 : Math.min(safePage, totalPages);

    return {
        limit: safeLimit,
        totalRecords,
        totalPages,
        hasPreviousPage: currentPage > 1 && totalPages > 0,
        currentPage,
        hasNextPage: totalPages > 0 && currentPage < totalPages,
        recordList,
    };
};

export const readEmailTemplate = async (templateName: string, data: Record<string, unknown> = {}): Promise<string> => {
    const templatePath = path.resolve(process.cwd(), "emailTemplates", templateName);
    return ejs.renderFile(templatePath, data);
};

export const sendSuccessResponse = <T>(res: Response, statusCode: number, message: string, data?: T): Response<TApiResponse<T>> => {
    const responseBody: TApiResponse<T> = {
        success: true,
        statusCode,
        message,
        ...(data !== undefined ? { data } : {}),
    };
    return res.status(statusCode).json(responseBody);
};

export const isPlainObject = (value: unknown): value is Record<string, unknown> => {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        return false;
    }
    const proto = Object.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
};

export const pickDefined = <T extends Record<string, unknown>>(obj: T): Partial<T> => {
    const result: Partial<T> = {};
    for (const [key, val] of Object.entries(obj)) {
        if (val !== undefined) {
            result[key as keyof T] = val as T[keyof T];
        }
    }
    return result;
};

export const parseSequelizeOrder = (order?: unknown, sort?: unknown): Order => {
    if (Array.isArray(order) && order.length > 0) {
        return order as Order;
    }
    if (typeof sort === "string" && sort.trim().length > 0) {
        return sort
            .split(",")
            .map((token) => token.trim())
            .filter(Boolean)
            .map((token) => (token.startsWith("-") ? ([token.slice(1), "DESC"] as [string, "DESC"]) : ([token, "ASC"] as [string, "ASC"])));
    }
    return PAGINATION_ORDER;
};

export const normalizeLanguage = (lang?: string | null): APP_LANGUAGE => {
    const normalized = String(lang || "")
        .trim()
        .toLowerCase();

    if (normalized.startsWith("hi")) {
        return APP_LANGUAGE.HI;
    }
    if (normalized.startsWith("en")) {
        return APP_LANGUAGE.EN;
    }
    return APP_LANGUAGE.GU;
};

export const isAdminUser = (req: Request): boolean => {
    return req.user?.userType === USER_TYPE.ADMIN || req.user?.userType === USER_TYPE.SUB_ADMIN;
};

export const normalizeOptionalString = (value: unknown): string | null | undefined => {
    if (value === undefined) {
        return undefined;
    }
    if (value === null) {
        return null;
    }
    const trimmed = String(value).trim();
    return trimmed.length > 0 ? trimmed : null;
};

/**
 * Safely normalizes a Date instance (e.g. from Joi.date().iso()) or ISO string to YYYY-MM-DD.
 * Avoids `String(date).slice(0, 10)` which truncates Date.toString() into "Mon Dec 21" (year 2001).
 */
export const toIsoDateOnly = (value: unknown): string => {
    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? "" : value.toISOString().slice(0, 10);
    }
    const raw = String(value ?? "").trim();
    if (!raw) {
        return "";
    }
    const isoMatch = /^(\d{4}-\d{2}-\d{2})/.exec(raw);
    if (isoMatch) {
        return isoMatch[1];
    }
    const parsed = new Date(raw);
    return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString().slice(0, 10);
};

export const resolveRequestLanguage = (req: Request): APP_LANGUAGE => {
    if (req.user?.language) {
        return normalizeLanguage(req.user.language);
    }
    if (req.customHeaders?.language) {
        return normalizeLanguage(req.customHeaders.language);
    }
    return APP_LANGUAGE.GU;
};

/**
 * Normalizes single/multi attachment inputs so attachmentUrl and attachmentUrls always stay in sync.
 */
export const resolveAttachmentFields = (attachmentUrls?: string[] | null, attachmentUrl?: string | null): { attachmentUrl: string | null; attachmentUrls: string[] } | undefined => {
    if (attachmentUrls !== undefined) {
        const uniqueClean = Array.from(new Set((attachmentUrls ?? []).map((u) => String(u ?? "").trim()).filter((u) => u.length > 0))).slice(0, 10);
        return {
            attachmentUrl: uniqueClean[0] ?? null,
            attachmentUrls: uniqueClean,
        };
    }

    if (attachmentUrl !== undefined) {
        const cleanSingle = normalizeOptionalString(attachmentUrl) ?? null;
        return {
            attachmentUrl: cleanSingle,
            attachmentUrls: cleanSingle ? [cleanSingle] : [],
        };
    }

    return undefined;
};
