export const FILE_STORE = {
    DEFAULT_MAX_FILE_SIZE_BYTES: 10 * 1024 * 1024,
    MAX_FILES_PER_REQUEST: 10,
    UPLOAD_SUBFOLDERS: {
        IMAGES: "images",
        DOCUMENTS: "documents",
        TEMP: "temp",
    },
    ALLOWED_IMAGE_MIME_TYPES: ["image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif"],
    ALLOWED_DOCUMENT_MIME_TYPES: ["application/pdf", "text/csv", "application/vnd.ms-excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
} as const;
