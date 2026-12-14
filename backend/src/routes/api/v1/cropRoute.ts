import { Router } from "express";
import { container } from "tsyringe";
import { CropController } from "../../../controllers/cropController";
import { cropValidator } from "../../../validations/cropValidator";

const router = Router();
const cropController = container.resolve(CropController);

router.get("/paginatedRecords", cropValidator.getAllWithPaginationValidator, cropController.getAllWithPagination);
router.get("/", cropValidator.getAllValidator, cropController.getAll);
router.get("/:id", cropValidator.getByIdValidator, cropController.getById);
router.post("/", cropValidator.createValidator, cropController.create);
router.put("/:id", cropValidator.updateValidator, cropController.update);
router.delete("/:id", cropValidator.deleteValidator, cropController.delete);

export default router;
