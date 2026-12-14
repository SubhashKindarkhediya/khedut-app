import { Router } from "express";
import { container } from "tsyringe";
import { IncomeController } from "../../../controllers/incomeController";
import { incomeValidator } from "../../../validations/incomeValidator";

const router = Router();
const incomeController = container.resolve(IncomeController);

router.get("/paginatedRecords", incomeValidator.getAllWithPaginationValidator, incomeController.getAllWithPagination);
router.get("/", incomeValidator.getAllValidator, incomeController.getAll);
router.get("/:id", incomeValidator.getByIdValidator, incomeController.getById);
router.post("/", incomeValidator.createValidator, incomeController.create);
router.put("/:id", incomeValidator.updateValidator, incomeController.update);
router.delete("/:id", incomeValidator.deleteValidator, incomeController.delete);

export default router;
