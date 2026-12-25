import { Router } from "express";
import { container } from "tsyringe";
import { FarmController } from "../../../controllers/farmController";
import { farmValidator } from "../../../validations/farmValidator";

const router = Router();
const farmController = container.resolve(FarmController);

router.get("/paginatedRecords", farmValidator.getAllWithPaginationValidator, farmController.getAllWithPagination);
router.get("/", farmValidator.getAllValidator, farmController.getAll);
router.get("/:id", farmValidator.getByIdValidator, farmController.getById);
router.post("/", farmValidator.createValidator, farmController.create);
router.put("/:id", farmValidator.updateValidator, farmController.update);
router.patch("/:id/yearStatus", farmValidator.yearStatusValidator, farmController.updateYearStatus);
router.delete("/:id", farmValidator.deleteValidator, farmController.delete);

export default router;
