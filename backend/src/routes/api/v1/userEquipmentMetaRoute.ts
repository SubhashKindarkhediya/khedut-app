import { Router } from "express";
import { container } from "tsyringe";
import { UserEquipmentMetaController } from "../../../controllers/userEquipmentMetaController";
import { userEquipmentMetaValidator } from "../../../validations/userEquipmentMetaValidator";

const router = Router();
const userEquipmentMetaController = container.resolve(UserEquipmentMetaController);

router.get("/paginatedRecords", userEquipmentMetaValidator.getAllWithPaginationValidator, userEquipmentMetaController.getAllWithPagination);
router.get("/context", userEquipmentMetaValidator.getContextValidator, userEquipmentMetaController.getContext);
router.get("/", userEquipmentMetaValidator.getAllValidator, userEquipmentMetaController.getAll);
router.get("/:id", userEquipmentMetaValidator.getByIdValidator, userEquipmentMetaController.getById);
router.post("/", userEquipmentMetaValidator.createValidator, userEquipmentMetaController.create);
router.put("/:id", userEquipmentMetaValidator.updateValidator, userEquipmentMetaController.update);
router.patch("/:id", userEquipmentMetaValidator.updateValidator, userEquipmentMetaController.update);
router.delete("/:id", userEquipmentMetaValidator.deleteValidator, userEquipmentMetaController.delete);

export default router;
