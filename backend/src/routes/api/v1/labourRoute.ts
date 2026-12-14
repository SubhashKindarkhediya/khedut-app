import { Router } from "express";
import { container } from "tsyringe";
import { LabourController } from "../../../controllers/labourController";
import { labourValidator } from "../../../validations/labourValidator";

const router = Router();
const labourController = container.resolve(LabourController);

router.get("/paginatedRecords", labourValidator.getAllWithPaginationValidator, labourController.getAllWithPagination);
router.get("/", labourValidator.getAllValidator, labourController.getAll);
router.get("/:id", labourValidator.getByIdValidator, labourController.getById);
router.post("/", labourValidator.createValidator, labourController.create);
router.put("/:id", labourValidator.updateValidator, labourController.update);
router.delete("/:id", labourValidator.deleteValidator, labourController.delete);

export default router;
