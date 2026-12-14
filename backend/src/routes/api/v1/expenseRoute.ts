import { Router } from "express";
import { container } from "tsyringe";
import { ExpenseController } from "../../../controllers/expenseController";
import { expenseValidator } from "../../../validations/expenseValidator";

const router = Router();
const expenseController = container.resolve(ExpenseController);

router.get("/paginatedRecords", expenseValidator.getAllWithPaginationValidator, expenseController.getAllWithPagination);
router.get("/", expenseValidator.getAllValidator, expenseController.getAll);
router.get("/:id", expenseValidator.getByIdValidator, expenseController.getById);
router.post("/", expenseValidator.createValidator, expenseController.create);
router.put("/:id", expenseValidator.updateValidator, expenseController.update);
router.delete("/:id", expenseValidator.deleteValidator, expenseController.delete);

export default router;
