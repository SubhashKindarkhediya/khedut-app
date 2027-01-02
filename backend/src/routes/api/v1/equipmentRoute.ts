import { Router } from "express";
import { container } from "tsyringe";
import { EquipmentController } from "../../../controllers/equipmentController";
import { equipmentValidator } from "../../../validations/equipmentValidator";

const router = Router();
const equipmentController = container.resolve(EquipmentController);

router.get("/paginatedRecords", equipmentValidator.getAllWithPaginationValidator, equipmentController.getAllWithPagination);
router.get("/", equipmentValidator.getAllValidator, equipmentController.getAll);
router.get("/:id", equipmentValidator.getByIdValidator, equipmentController.getById);
router.post("/", equipmentValidator.createValidator, equipmentController.create);
router.put("/:id", equipmentValidator.updateValidator, equipmentController.update);
router.delete("/:id", equipmentValidator.deleteValidator, equipmentController.delete);

export default router;
