import { Router } from "express";
import { container } from "tsyringe";
import { EquipmentExpenseController } from "../../../controllers/equipmentExpenseController";
import { equipmentExpenseValidator } from "../../../validations/equipmentExpenseValidator";

const router = Router();
const equipmentExpenseController = container.resolve(EquipmentExpenseController);

router.get("/paginatedRecords", equipmentExpenseValidator.getAllWithPaginationValidator, equipmentExpenseController.getAllWithPagination);
router.get("/", equipmentExpenseValidator.getAllValidator, equipmentExpenseController.getAll);
router.get("/:id", equipmentExpenseValidator.getByIdValidator, equipmentExpenseController.getById);
router.post("/", equipmentExpenseValidator.createValidator, equipmentExpenseController.create);
router.put("/:id", equipmentExpenseValidator.updateValidator, equipmentExpenseController.update);
router.delete("/:id", equipmentExpenseValidator.deleteValidator, equipmentExpenseController.delete);

export default router;
