import { Router } from "express";
import { FILE_STORE } from "../../../constants/fileStore";
import { uploadController } from "../../../controllers/uploadController";
import { createFileUploadMiddleware } from "../../../middlewares/fileUpload";

const router = Router();
const imageUploadMiddleware = createFileUploadMiddleware({
    subFolder: FILE_STORE.UPLOAD_SUBFOLDERS.IMAGES,
    allowedMimeTypes: FILE_STORE.ALLOWED_IMAGE_MIME_TYPES,
});

router.post("/image", imageUploadMiddleware.single("file"), uploadController.uploadImage);

export default router;
