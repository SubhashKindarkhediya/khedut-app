import { Router } from "express";
import { container } from "tsyringe";
import { FarmYearController } from "../../../controllers/farmYearController";
import { farmYearValidator } from "../../../validations/farmYearValidator";

const router = Router();
const farmYearController = container.resolve(FarmYearController);

router.get("/paginatedRecords", farmYearValidator.getAllWithPaginationValidator, farmYearController.getAllWithPagination);
router.get("/", farmYearValidator.getAllValidator, farmYearController.getAll);
router.get("/:id", farmYearValidator.getByIdValidator, farmYearController.getById);
router.post("/", farmYearValidator.createValidator, farmYearController.create);
router.put("/:id", farmYearValidator.updateValidator, farmYearController.update);
router.delete("/:id", farmYearValidator.deleteValidator, farmYearController.delete);

export default router;
