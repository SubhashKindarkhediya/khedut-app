import { apiClient } from "../configs/apiClient";
import { API_ENDPOINTS } from "../constants";
import type { IApiResponse } from "../types";

export interface IUploadedImageResponse {
    url: string;
    filename: string;
    mimeType: string;
    size: number;
}

export const uploadService = {
    async uploadImage(asset: { uri: string; mimeType?: string | null; fileName?: string | null }): Promise<IUploadedImageResponse> {
        const uri = asset.uri;
        const fallbackExt = uri.split(".").pop()?.split("?")[0]?.toLowerCase() || "jpg";
        const fileName = asset.fileName || `bill-${Date.now()}.${fallbackExt}`;
        const mimeType = asset.mimeType || (fallbackExt === "png" ? "image/png" : "image/jpeg");

        const formData = new FormData();
        formData.append("file", {
            uri,
            name: fileName,
            type: mimeType,
        } as unknown as Blob);

        const response = await apiClient.post<IApiResponse<IUploadedImageResponse>>(API_ENDPOINTS.UPLOAD.IMAGE, formData, {
            headers: {
                "Content-Type": "multipart/form-data",
            },
            transformRequest: (data) => data,
        });
        return response.data.data;
    },
};
